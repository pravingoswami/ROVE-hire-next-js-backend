import https from "https";
import { randomUUID } from "crypto";
import readline from "readline/promises";
import { stdin as input, stdout as output } from "process";

import { google } from "googleapis";

import { env } from "../config/env";
import {
  canAutoGenerateMeetLinks,
  formatGoogleMeetError,
  getGoogleAuthClient,
  isGoogleCalendarConfigured,
} from "./google-auth.service";

export interface CreateMeetEventInput {
  summary: string;
  description: string;
  startTime: Date;
  durationMinutes?: number;
  attendeeEmails: string[];
}

export interface CreateMeetEventResult {
  meetLink: string;
  googleCalendarEventId: string;
}

export function buildInterviewAttendeeEmails(
  candidateEmail: string,
  interviewerName: string,
  extraEmails: string[] = []
): string[] {
  const emails = new Set<string>([candidateEmail, ...extraEmails]);

  if (interviewerName.includes("@")) {
    emails.add(interviewerName.trim().toLowerCase());
  }

  return [...emails];
}

function extractMeetLink(event: {
  hangoutLink?: string | null;
  conferenceData?: {
    entryPoints?: Array<{ entryPointType?: string | null; uri?: string | null }>;
  } | null;
}): string | undefined {
  if (event.hangoutLink) {
    return event.hangoutLink;
  }

  const videoEntry = event.conferenceData?.entryPoints?.find(
    (entry) => entry.entryPointType === "video"
  );

  return videoEntry?.uri ?? undefined;
}

export async function createInterviewMeetEvent(
  input: CreateMeetEventInput
): Promise<CreateMeetEventResult | null> {
  if (!canAutoGenerateMeetLinks()) {
    return null;
  }

  try {
    const meetLinkFromSpaces = await tryCreateMeetLinkViaMeetApi();
    if (meetLinkFromSpaces) {
      return meetLinkFromSpaces;
    }
  } catch (error) {
    console.error(
      "Google Meet API failed, trying Calendar API:",
      formatGoogleMeetError(error)
    );
  }

  return createInterviewCalendarEvent(input);
}

async function tryCreateMeetLinkViaMeetApi(): Promise<CreateMeetEventResult | null> {
  const auth = getGoogleAuthClient();
  if (!auth) {
    return null;
  }

  try {
    const meet = google.meet({ version: "v2", auth });
    const response = await meet.spaces.create({
      requestBody: {
        config: {
          accessType: "OPEN",
        },
      },
    });

    const meetLink = response.data.meetingUri;
    const googleCalendarEventId = response.data.name;

    if (!meetLink || !googleCalendarEventId) {
      return null;
    }

    return { meetLink, googleCalendarEventId };
  } catch (error) {
    console.error("Google Meet API space creation failed:", formatGoogleMeetError(error));
    return null;
  }
}

async function createInterviewCalendarEvent(
  input: CreateMeetEventInput
): Promise<CreateMeetEventResult> {
  const auth = getGoogleAuthClient();
  if (!auth) {
    throw new Error("Google authentication is not configured");
  }

  const durationMinutes =
    input.durationMinutes ?? env.googleCalendarDefaultDurationMinutes;
  const endTime = new Date(
    input.startTime.getTime() + durationMinutes * 60 * 1000
  );

  const calendar = google.calendar({ version: "v3", auth });

  const attendeeNote = input.attendeeEmails.length
    ? `\n\nParticipants:\n${input.attendeeEmails.map((email) => `- ${email}`).join("\n")}`
    : "";

  const response = await calendar.events.insert({
    calendarId: env.googleCalendarId,
    conferenceDataVersion: 1,
    sendUpdates: "all",
    requestBody: {
      summary: input.summary,
      description: `${input.description}${attendeeNote}`,
      start: {
        dateTime: input.startTime.toISOString(),
        timeZone: env.googleCalendarTimezone,
      },
      end: {
        dateTime: endTime.toISOString(),
        timeZone: env.googleCalendarTimezone,
      },
      attendees: input.attendeeEmails.map((email) => ({ email })),
      conferenceData: {
        createRequest: {
          requestId: randomUUID(),
          conferenceSolutionKey: { type: "hangoutsMeet" },
        },
      },
    },
  });

  const meetLink = extractMeetLink(response.data);
  const googleCalendarEventId = response.data.id;

  if (!meetLink || !googleCalendarEventId) {
    throw new Error("Google Calendar event was created without a Meet link");
  }

  return { meetLink, googleCalendarEventId };
}

export async function cancelInterviewMeetEvent(
  googleCalendarEventId: string
): Promise<void> {
  if (!isGoogleCalendarConfigured()) {
    return;
  }

  const auth = getGoogleAuthClient();
  if (!auth) {
    return;
  }

  if (googleCalendarEventId.startsWith("spaces/")) {
    return;
  }

  const calendar = google.calendar({ version: "v3", auth });
  await calendar.events.delete({
    calendarId: env.googleCalendarId,
    eventId: googleCalendarEventId,
    sendUpdates: "all",
  });
}

export { getGoogleMeetDiagnostics } from "./google-auth.service";

export const GOOGLE_MEET_SETUP_STEPS = [
  {
    step: 1,
    title: "Create a Google Cloud project",
    description:
      "Open Google Cloud Console and create a new project (or select an existing one) for ROVE Hire.",
    link: "https://console.cloud.google.com/projectcreate",
  },
  {
    step: 2,
    title: "Enable Google Calendar API and Google Meet API",
    description:
      "In APIs & Services → Library, enable both “Google Calendar API” and “Google Meet API”.",
    link: "https://console.cloud.google.com/apis/library",
  },
  {
    step: 3,
    title: "Personal Gmail (recommended): create OAuth credentials",
    description:
      "APIs & Services → Credentials → Create credentials → OAuth client ID → Desktop app. Add test user (your Gmail) on OAuth consent screen. Run: npm run google:oauth-setup",
    link: "https://console.cloud.google.com/apis/credentials",
  },
  {
    step: 4,
    title: "Set OAuth env vars in .env",
    description:
      "GOOGLE_OAUTH_CLIENT_ID, GOOGLE_OAUTH_CLIENT_SECRET, GOOGLE_OAUTH_REFRESH_TOKEN (from npm run google:oauth-setup). Do not set GOOGLE_CALENDAR_IMPERSONATE_EMAIL for personal Gmail.",
    link: null,
  },
  {
    step: 5,
    title: "Google Workspace (alternative): service account + delegation",
    description:
      "Create a service account, download JSON key → GOOGLE_CLIENT_EMAIL + GOOGLE_PRIVATE_KEY. Enable domain-wide delegation for Client ID with scopes: calendar + meetings.space.created. Set GOOGLE_CALENDAR_IMPERSONATE_EMAIL to a Workspace user.",
    link: "https://console.cloud.google.com/iam-admin/serviceaccounts",
  },
] as const;

import { Request, Response } from "express";

import {
  getGoogleMeetDiagnostics,
  isGoogleCalendarConfigured,
  canAutoGenerateMeetLinks,
} from "../services/google-auth.service";
import { GOOGLE_MEET_SETUP_STEPS } from "../services/google-calendar.service";
import { asyncHandler } from "../utils/asyncHandler";

export const getGoogleMeetIntegration = asyncHandler(
  async (_req: Request, res: Response) => {
    const diagnostics = await getGoogleMeetDiagnostics();

    res.json({
      success: true,
      data: {
        configured: isGoogleCalendarConfigured(),
        meetLinkCapable: canAutoGenerateMeetLinks() && diagnostics.meetLinkCapable,
        provider: "google_calendar",
        diagnostics,
        features: {
          autoMeetLinkOnSchedule: diagnostics.meetLinkCapable,
          calendarInvites: diagnostics.meetLinkCapable,
        },
        setupSteps: GOOGLE_MEET_SETUP_STEPS,
        envVars: {
          personalGmail: [
            "GOOGLE_OAUTH_CLIENT_ID",
            "GOOGLE_OAUTH_CLIENT_SECRET",
            "GOOGLE_OAUTH_REFRESH_TOKEN",
          ],
          workspace: [
            "GOOGLE_CLIENT_EMAIL",
            "GOOGLE_PRIVATE_KEY",
            "GOOGLE_CALENDAR_IMPERSONATE_EMAIL",
          ],
          shared: [
            "GOOGLE_CALENDAR_ID",
            "GOOGLE_CALENDAR_TIMEZONE",
            "GOOGLE_CALENDAR_DEFAULT_DURATION_MINUTES",
          ],
        },
      },
    });
  }
);

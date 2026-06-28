import https from "https";

import { google } from "googleapis";

import { env } from "../config/env";

export const GOOGLE_CALENDAR_SCOPES = [
  "https://www.googleapis.com/auth/calendar",
  "https://www.googleapis.com/auth/meetings.space.created",
];

type GoogleAuthClient =
  | InstanceType<typeof google.auth.OAuth2>
  | InstanceType<typeof google.auth.JWT>;

function applyTlsFix(auth: GoogleAuthClient): void {
  if (!env.googleTlsAllowInvalid) {
    return;
  }

  const agent = new https.Agent({ rejectUnauthorized: false });

  if ("transporter" in auth && auth.transporter?.defaults) {
    auth.transporter.defaults.agent = agent;
  }
}

export function isGoogleServiceAccountConfigured(): boolean {
  return Boolean(env.googleClientEmail && env.googlePrivateKey);
}

export function isGoogleOAuthConfigured(): boolean {
  return Boolean(
    env.googleOauthClientId &&
      env.googleOauthClientSecret &&
      env.googleOauthRefreshToken
  );
}

export function isGoogleCalendarConfigured(): boolean {
  return isGoogleOAuthConfigured() || isGoogleServiceAccountConfigured();
}

export function canAutoGenerateMeetLinks(): boolean {
  if (isGoogleOAuthConfigured()) {
    return true;
  }

  return (
    isGoogleServiceAccountConfigured() &&
    Boolean(env.googleCalendarImpersonateEmail)
  );
}

export function getGoogleAuthMode():
  | "oauth"
  | "service_account_impersonation"
  | "service_account_only"
  | "none" {
  if (isGoogleOAuthConfigured()) {
    return "oauth";
  }

  if (
    isGoogleServiceAccountConfigured() &&
    env.googleCalendarImpersonateEmail
  ) {
    return "service_account_impersonation";
  }

  if (isGoogleServiceAccountConfigured()) {
    return "service_account_only";
  }

  return "none";
}

export function getGoogleAuthClient(): GoogleAuthClient | null {
  if (isGoogleOAuthConfigured()) {
    const oauth2 = new google.auth.OAuth2(
      env.googleOauthClientId,
      env.googleOauthClientSecret,
      env.googleOauthRedirectUri
    );

    oauth2.setCredentials({
      refresh_token: env.googleOauthRefreshToken,
    });
    applyTlsFix(oauth2);
    return oauth2;
  }

  if (!isGoogleServiceAccountConfigured()) {
    return null;
  }

  const auth = new google.auth.JWT({
    email: env.googleClientEmail,
    key: env.googlePrivateKey,
    scopes: GOOGLE_CALENDAR_SCOPES,
    subject: env.googleCalendarImpersonateEmail || undefined,
  });
  applyTlsFix(auth);
  return auth;
}

function isPrivateKeyWellFormatted(): boolean {
  const key = env.googlePrivateKey;
  return (
    key.startsWith("-----BEGIN PRIVATE KEY-----") &&
    key.trimEnd().endsWith("-----END PRIVATE KEY-----") &&
    key.includes("\n")
  );
}

async function testGoogleAuth(
  subject?: string
): Promise<{ ok: boolean; error?: string }> {
  if (!isGoogleServiceAccountConfigured()) {
    return { ok: false, error: "Service account not configured" };
  }

  const auth = new google.auth.JWT({
    email: env.googleClientEmail,
    key: env.googlePrivateKey,
    scopes: GOOGLE_CALENDAR_SCOPES,
    subject,
  });
  applyTlsFix(auth);

  try {
    await auth.authorize();
    return { ok: true };
  } catch (error) {
    const err = error as {
      message?: string;
      response?: { data?: { error_description?: string } };
    };

    return {
      ok: false,
      error:
        err.response?.data?.error_description ??
        err.message ??
        "Authentication failed",
    };
  }
}

async function testOAuthAuth(): Promise<{ ok: boolean; error?: string }> {
  const auth = getGoogleAuthClient();
  if (!auth || !isGoogleOAuthConfigured()) {
    return { ok: false, error: "OAuth not configured" };
  }

  try {
    const token = await auth.getAccessToken();
    return { ok: Boolean(token.token) };
  } catch (error) {
    const err = error as { message?: string };
    return { ok: false, error: err.message ?? "OAuth authentication failed" };
  }
}

export async function getGoogleMeetDiagnostics(): Promise<{
  privateKeyFormatValid: boolean;
  serviceAccountAuthOk: boolean;
  impersonationAuthOk: boolean;
  oauthAuthOk: boolean;
  authMode: ReturnType<typeof getGoogleAuthMode>;
  meetLinkCapable: boolean;
  issue: string | null;
  recommendation: string | null;
}> {
  const privateKeyFormatValid = isPrivateKeyWellFormatted();
  const serviceAccount = await testGoogleAuth();
  const impersonation = env.googleCalendarImpersonateEmail
    ? await testGoogleAuth(env.googleCalendarImpersonateEmail)
    : { ok: false, error: "GOOGLE_CALENDAR_IMPERSONATE_EMAIL not set" };
  const oauth = await testOAuthAuth();

  const authMode = getGoogleAuthMode();
  const meetLinkCapable = oauth.ok || impersonation.ok;

  let issue: string | null = null;
  let recommendation: string | null = null;

  if (!privateKeyFormatValid && isGoogleServiceAccountConfigured()) {
    issue = "GOOGLE_PRIVATE_KEY format looks invalid.";
    recommendation =
      "Keep the key in double quotes with \\n line breaks, or use GOOGLE_OAUTH_REFRESH_TOKEN instead.";
  } else if (oauth.ok) {
    issue = null;
    recommendation = null;
  } else if (isGoogleOAuthConfigured() && !oauth.ok) {
    issue = oauth.error ?? "OAuth refresh token is invalid or expired.";
    recommendation =
      "Run npm run google:oauth-setup to generate a new GOOGLE_OAUTH_REFRESH_TOKEN.";
  } else if (!meetLinkCapable && isGoogleServiceAccountConfigured()) {
    if (!isGoogleOAuthConfigured() && !env.googleCalendarImpersonateEmail) {
      issue =
        "Service account is configured, but OAuth or Workspace impersonation is required to create Meet links.";
      recommendation =
        "For personal Gmail: set GOOGLE_OAUTH_CLIENT_ID, GOOGLE_OAUTH_CLIENT_SECRET, and GOOGLE_OAUTH_REFRESH_TOKEN (run: npm run google:oauth-setup). Service account keys alone cannot create Meet links.";
    } else if (
      env.googleCalendarImpersonateEmail?.endsWith("@gmail.com") &&
      !impersonation.ok
    ) {
      issue =
        "Personal @gmail.com cannot use GOOGLE_CALENDAR_IMPERSONATE_EMAIL. Use OAuth instead.";
      recommendation =
        "Comment out GOOGLE_CALENDAR_IMPERSONATE_EMAIL and run npm run google:oauth-setup.";
    } else {
      issue =
        impersonation.error ??
        "Service account works, but Meet links need OAuth or Google Workspace domain-wide delegation.";
      recommendation =
        "Either configure OAuth (recommended for personal Gmail) or enable domain-wide delegation for a Google Workspace user.";
    }
  }

  return {
    privateKeyFormatValid,
    serviceAccountAuthOk: serviceAccount.ok,
    impersonationAuthOk: impersonation.ok,
    oauthAuthOk: oauth.ok,
    authMode,
    meetLinkCapable,
    issue,
    recommendation,
  };
}

export function formatGoogleMeetError(error: unknown): string {
  const err = error as {
    message?: string;
    response?: { data?: { error_description?: string; error?: string } };
  };

  if (err.response?.data?.error_description) {
    return err.response.data.error_description;
  }

  if (err.message?.includes("unauthorized_client")) {
    return "Personal Gmail cannot use service-account impersonation. Configure OAuth (GOOGLE_OAUTH_*) or use a Google Workspace account with domain-wide delegation.";
  }

  return err.message ?? "Google Meet link creation failed";
}

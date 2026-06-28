import dotenv from "dotenv";

dotenv.config();

function stripQuotes(value: string): string {
  return value.replace(/^['"]|['"]$/g, "");
}

function normalizePrefix(value: string): string {
  return value.replace(/^\/+|\/+$/g, "");
}

function normalizeOrigin(value: string): string {
  return stripQuotes(value.trim()).replace(/\/+$/g, "");
}

function parseAllowedOrigins(...values: Array<string | undefined>): string[] {
  const origins = new Set<string>();

  for (const value of values) {
    if (!value) {
      continue;
    }

    for (const part of value.split(",")) {
      const origin = normalizeOrigin(part);
      if (origin) {
        origins.add(origin);
      }
    }
  }

  return [...origins];
}

const defaultDevOrigins = [
  "http://localhost:3000",
  "http://127.0.0.1:3000",
  "http://localhost:5173",
  "http://127.0.0.1:5173",
];

const defaultProductionOrigins = [
  "https://glittering-tartufo-9783cb.netlify.app",
];

export const env = {
  port: Number(process.env.PORT) || 4000,
  nodeEnv: process.env.NODE_ENV ?? "development",
  isProduction: process.env.NODE_ENV === "production",
  frontendUrl: normalizeOrigin(process.env.FRONTEND_URL ?? "http://localhost:3000"),
  frontendUrls: parseAllowedOrigins(
    process.env.FRONTEND_URLS,
    process.env.FRONTEND_URL
  ),
  mongodbUri: stripQuotes(process.env.MONGODB_URI ?? ""),
  mongodbTlsAllowInvalid: process.env.MONGODB_TLS_ALLOW_INVALID === "true",
  jwtSecret:
    stripQuotes(process.env.JWT_SECRET ?? "") || "rove-hire-dev-secret",
  jwtExpiresIn: process.env.JWT_EXPIRES_IN ?? "7d",
  r2AccountId: stripQuotes(process.env.R2_ACCOUNT_ID ?? ""),
  r2Endpoint: stripQuotes(process.env.R2_ENDPOINT ?? ""),
  r2AccessKeyId: stripQuotes(process.env.R2_ACCESS_KEY_ID ?? ""),
  r2SecretAccessKey: stripQuotes(process.env.R2_SECRET_ACCESS_KEY ?? ""),
  r2BucketName: stripQuotes(process.env.R2_BUCKET_NAME ?? ""),
  r2KeyPrefix: normalizePrefix(
    stripQuotes(process.env.R2_KEY_PREFIX ?? "documents")
  ),
  uploadsDir: stripQuotes(process.env.UPLOADS_DIR ?? "uploads"),
  smtpHost: stripQuotes(process.env.SMTP_HOST ?? ""),
  smtpPort: Number(process.env.SMTP_PORT) || 587,
  smtpSecure: process.env.SMTP_SECURE === "true",
  smtpUser: stripQuotes(process.env.SMTP_USER ?? ""),
  smtpPass: stripQuotes(process.env.SMTP_PASS ?? ""),
  emailFrom: stripQuotes(process.env.EMAIL_FROM ?? "noreply@rovehire.demo"),
  hrNotificationEmail: stripQuotes(process.env.HR_NOTIFICATION_EMAIL ?? ""),
  googleClientEmail: stripQuotes(process.env.GOOGLE_CLIENT_EMAIL ?? ""),
  googlePrivateKey: stripQuotes(process.env.GOOGLE_PRIVATE_KEY ?? "").replace(
    /\\n/g,
    "\n"
  ),
  googleCalendarId: stripQuotes(process.env.GOOGLE_CALENDAR_ID ?? "primary"),
  googleCalendarTimezone: stripQuotes(
    process.env.GOOGLE_CALENDAR_TIMEZONE ?? "UTC"
  ),
  googleCalendarImpersonateEmail: stripQuotes(
    process.env.GOOGLE_CALENDAR_IMPERSONATE_EMAIL ?? ""
  ),
  googleCalendarDefaultDurationMinutes:
    Number(process.env.GOOGLE_CALENDAR_DEFAULT_DURATION_MINUTES) || 60,
  googleTlsAllowInvalid: process.env.GOOGLE_TLS_ALLOW_INVALID === "true",
  googleOauthClientId: stripQuotes(process.env.GOOGLE_OAUTH_CLIENT_ID ?? ""),
  googleOauthClientSecret: stripQuotes(process.env.GOOGLE_OAUTH_CLIENT_SECRET ?? ""),
  googleOauthRefreshToken: stripQuotes(process.env.GOOGLE_OAUTH_REFRESH_TOKEN ?? ""),
  googleOauthRedirectUri: stripQuotes(
    process.env.GOOGLE_OAUTH_REDIRECT_URI ?? "http://localhost:3333/oauth2callback"
  ),
};

export function validateEnv(): void {
  const missing: string[] = [];

  if (!env.mongodbUri) {
    missing.push("MONGODB_URI");
  }

  if (missing.length > 0) {
    throw new Error(
      `Missing required environment variable(s): ${missing.join(", ")}`
    );
  }
}

export function getR2Endpoint(): string {
  if (env.r2Endpoint) {
    return env.r2Endpoint;
  }

  if (env.r2AccountId) {
    return `https://${env.r2AccountId}.r2.cloudflarestorage.com`;
  }

  return "";
}

export function isR2Configured(): boolean {
  return Boolean(
    getR2Endpoint() &&
      env.r2AccessKeyId &&
      env.r2SecretAccessKey &&
      env.r2BucketName
  );
}

export function getStorageMode(): "r2" | "local" {
  return isR2Configured() ? "r2" : "local";
}

export function isEmailConfigured(): boolean {
  return Boolean(env.smtpHost && env.smtpUser && env.smtpPass && env.emailFrom);
}

export function getAllowedOrigins(): string[] {
  return parseAllowedOrigins(
    env.frontendUrls.join(","),
    env.frontendUrl,
    ...defaultProductionOrigins,
    ...defaultDevOrigins
  );
}

export function isOriginAllowed(origin: string | undefined): boolean {
  if (!origin) {
    return true;
  }

  const normalized = normalizeOrigin(origin);
  return getAllowedOrigins().includes(normalized);
}

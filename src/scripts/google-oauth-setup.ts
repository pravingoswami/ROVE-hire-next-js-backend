import http from "http";
import { URL } from "url";

import { google } from "googleapis";

import { env } from "../config/env";
import { GOOGLE_CALENDAR_SCOPES } from "../services/google-auth.service";

async function main(): Promise<void> {
  const clientId = env.googleOauthClientId || process.argv[2];
  const clientSecret = env.googleOauthClientSecret || process.argv[3];

  if (!clientId || !clientSecret) {
    console.error(
      "Set GOOGLE_OAUTH_CLIENT_ID and GOOGLE_OAUTH_CLIENT_SECRET in .env, or pass as args."
    );
    console.error("Usage: npm run google:oauth-setup");
    process.exit(1);
  }

  const redirectUri = env.googleOauthRedirectUri;
  const oauth2 = new google.auth.OAuth2(clientId, clientSecret, redirectUri);

  const authUrl = oauth2.generateAuthUrl({
    access_type: "offline",
    prompt: "consent",
    scope: GOOGLE_CALENDAR_SCOPES,
  });

  console.log("\n1. Open this URL in your browser and sign in with your Gmail:\n");
  console.log(authUrl);
  console.log(
    `\n2. After approving, you will be redirected to ${redirectUri}\n`
  );

  const code = await waitForOAuthCode(redirectUri);

  const { tokens } = await oauth2.getToken(code);

  if (!tokens.refresh_token) {
    console.error(
      "No refresh token returned. Revoke app access at https://myaccount.google.com/permissions and run again with prompt=consent."
    );
    process.exit(1);
  }

  console.log("\nAdd these to your .env:\n");
  console.log(`GOOGLE_OAUTH_CLIENT_ID=${clientId}`);
  console.log(`GOOGLE_OAUTH_CLIENT_SECRET=${clientSecret}`);
  console.log(`GOOGLE_OAUTH_REFRESH_TOKEN=${tokens.refresh_token}`);
  console.log(`GOOGLE_OAUTH_REDIRECT_URI=${redirectUri}`);
  console.log(
    "\nOptional: comment out GOOGLE_CALENDAR_IMPERSONATE_EMAIL for personal Gmail.\n"
  );
}

function waitForOAuthCode(redirectUri: string): Promise<string> {
  const redirect = new URL(redirectUri);
  const port = Number(redirect.port || 80);

  return new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => {
      try {
        const requestUrl = new URL(req.url ?? "/", `http://localhost:${port}`);
        const code = requestUrl.searchParams.get("code");
        const error = requestUrl.searchParams.get("error");

        if (error) {
          res.writeHead(400, { "Content-Type": "text/plain" });
          res.end(`OAuth error: ${error}`);
          server.close();
          reject(new Error(error));
          return;
        }

        if (!code) {
          res.writeHead(400, { "Content-Type": "text/plain" });
          res.end("Missing code parameter");
          return;
        }

        res.writeHead(200, { "Content-Type": "text/html" });
        res.end("<h1>Success</h1><p>You can close this tab and return to the terminal.</p>");
        server.close();
        resolve(code);
      } catch (error) {
        server.close();
        reject(error);
      }
    });

    server.listen(port, () => {
      console.log(`Waiting for OAuth callback on port ${port}...`);
    });

    server.on("error", reject);
  });
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});

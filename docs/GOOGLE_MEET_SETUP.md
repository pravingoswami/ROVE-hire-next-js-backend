# Google Meet integration setup

ROVE Hire creates a Google Calendar event with a Google Meet link whenever HR schedules an interview (when integration is configured).

## How it works

1. HR calls `POST /candidates/:id/interviews` with interview details.
2. If Google Calendar credentials are set, the API creates a calendar event with a Meet link.
3. The `meetLink` is stored on the interview and returned from:
   - `GET /candidates/:id` (interviews array)
   - `GET /interviews` (list)
   - `GET /interviews/:id` (detail page)
4. The candidate receives the Meet link in the interview scheduled email.

If Google is not configured, you can pass an optional `meetLink` in the schedule request body.

Check integration status and setup steps via:

```http
GET /integrations/google-meet
Authorization: Bearer <token>
```

---

## Step-by-step: Google Cloud account setup

### 1. Create a Google Cloud project

1. Go to [Google Cloud Console](https://console.cloud.google.com/).
2. Click the project dropdown → **New Project**.
3. Name it e.g. `ROVE Hire` → **Create**.

### 2. Enable Google Calendar API

1. Open **APIs & Services** → **Library**.
2. Search for **Google Calendar API**.
3. Click **Enable**.

Direct link: https://console.cloud.google.com/apis/library/calendar-json.googleapis.com

### 3. Create a service account

1. Go to **APIs & Services** → **Credentials**.
2. **Create credentials** → **Service account**.
3. Name: `rove-hire-calendar` → **Create and continue**.
4. Skip optional role grants → **Done**.

Direct link: https://console.cloud.google.com/iam-admin/serviceaccounts

### 4. Create and download a JSON key

1. Open the service account you created.
2. **Keys** tab → **Add key** → **Create new key** → **JSON**.
3. Save the downloaded file securely (never commit it to git).

From the JSON file, copy:

- `client_email` → `GOOGLE_CLIENT_EMAIL`
- `private_key` → `GOOGLE_PRIVATE_KEY`

### 5. Add environment variables

Add to your `.env`:

```env
GOOGLE_CLIENT_EMAIL=rove-hire-calendar@your-project.iam.gserviceaccount.com
GOOGLE_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\n...\n-----END PRIVATE KEY-----\n"
GOOGLE_CALENDAR_ID=primary
GOOGLE_CALENDAR_TIMEZONE=America/New_York
GOOGLE_CALENDAR_DEFAULT_DURATION_MINUTES=60

# Optional — Google Workspace only (see step 6)
# GOOGLE_CALENDAR_IMPERSONATE_EMAIL=hr@yourcompany.com
```

**Notes:**

- Keep the private key in quotes so newlines work as `\n`.
- `GOOGLE_CALENDAR_ID` defaults to `primary` (the service account’s calendar).
- Set `GOOGLE_CALENDAR_TIMEZONE` to your HR team’s timezone.

### 6. Production: Google Workspace (recommended)

For invites from your company calendar (e.g. `hr@yourcompany.com`):

1. In Google Workspace Admin: **Security** → **API controls** → **Domain-wide delegation**.
2. Add the service account **Client ID** with scope:
   ```
   https://www.googleapis.com/auth/calendar
   ```
3. In the service account details, enable **Domain-wide delegation**.
4. Set `GOOGLE_CALENDAR_IMPERSONATE_EMAIL=hr@yourcompany.com`.

Docs: https://developers.google.com/workspace/guides/create-credentials#service-account

### 7. Alternative: share a calendar (no Workspace)

1. Open [Google Calendar](https://calendar.google.com) with your HR account.
2. Calendar settings → **Share with specific people**.
3. Add the service account email with **Make changes to events**.
4. Copy the **Calendar ID** from calendar settings.
5. Set `GOOGLE_CALENDAR_ID` to that ID.

---

## API examples

### Schedule interview (auto Meet link)

```http
POST /candidates/:candidateId/interviews
Authorization: Bearer <token>
Content-Type: application/json

{
  "scheduledAt": "2026-07-15T14:00:00.000Z",
  "type": "technical",
  "interviewerName": "Jane Smith",
  "notes": "Focus on system design",
  "durationMinutes": 60
}
```

Response includes `interview.meetLink`.

### Schedule with manual Meet link (no Google config)

```json
{
  "scheduledAt": "2026-07-15T14:00:00.000Z",
  "type": "screening",
  "interviewerName": "Jane Smith",
  "meetLink": "https://meet.google.com/xxx-yyyy-zzz"
}
```

### Get interview page data

```http
GET /interviews/:interviewId
```

Returns `interview.meetLink` and `googleMeetIntegration.configured`.

---

## Troubleshooting

| Issue | Fix |
|-------|-----|
| `GOOGLE_CALENDAR_ERROR` on schedule | Verify env vars, API enabled, and calendar access |
| No Meet link in response | Check `GET /integrations/google-meet` → `configured: false` |
| Attendees not receiving invites | Use Workspace impersonation or shared calendar |
| Invalid private key | Ensure key is quoted and `\n` newlines are preserved |

Restart the API after changing `.env`.

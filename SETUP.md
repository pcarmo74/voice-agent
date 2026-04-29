# Relay Setup

Practical setup guide for running Relay locally and deploying it to your own infrastructure.

**Most of the heavy lifting is automated.** With VS Code + Claude Code installed, open the chat panel and type `help me set up this project`. Claude Code reads [`CLAUDE.md`](CLAUDE.md) and walks you through everything below.

The sections here are the manual reference — useful when troubleshooting, when productising the boilerplate, or if you'd rather configure things yourself.

---

## Table of Contents

- [1. Tools](#1-tools)
- [2. Environment](#2-environment)
- [3. Firebase](#3-firebase)
- [4. Stripe](#4-stripe)
- [5. cal.com](#5-calcom)
- [6. Vapi](#6-vapi)
- [7. Local webhook tunnel (cloudflared)](#7-local-webhook-tunnel-cloudflared)
- [8. Twilio *(in progress)*](#8-twilio-in-progress)
- [9. Run + Deploy](#9-run--deploy)
- [10. Customise for your own business](#10-customise-for-your-own-business)
- [Troubleshooting](#troubleshooting)

---

## 1. Tools

You need:
- **VS Code** — [code.visualstudio.com](https://code.visualstudio.com)
- **Claude Code** extension (search for it in the VS Code Extensions panel)
- **Git** — [git-scm.com](https://git-scm.com/download/win)
- **Node.js 20+** — [nodejs.org](https://nodejs.org)
- **pnpm** — `npm install -g pnpm` after Node is installed
- **cloudflared** *(needed for local Vapi webhook testing)*
  - Windows: `winget install Cloudflare.cloudflared`
  - macOS: `brew install cloudflared`
- **Stripe CLI** *(only needed for local Stripe webhook testing)*
  - Windows: `winget install Stripe.StripeCLI`
  - macOS: `brew install stripe/stripe-cli/stripe`

---

## 2. Environment

```bash
git clone <your-repo-url>
cd ai-voice-agent
pnpm install
cp .env.example .env.local
```

### Cookie secrets

Generate two random secrets — these sign auth cookies via `next-firebase-auth-edge`:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
```

Run twice. Paste the values into `COOKIE_SECRET_CURRENT` and `COOKIE_SECRET_PREVIOUS` in `.env.local`.

### App URL

Set `NEXT_PUBLIC_APP_URL=http://localhost:3000` for local dev. Update to your deploy URL in production.

---

## 3. Firebase

### Create project

1. Go to [console.firebase.google.com](https://console.firebase.google.com) and create a new project
2. Disable Google Analytics if prompted (not needed)

### Client config

Project Settings (gear icon) → Your apps → Web (`</>`) icon → Register app.

You'll see a `firebaseConfig` object. Map it to `.env.local`:

| Config key | Env variable |
|-----------|-------------|
| `apiKey` | `NEXT_PUBLIC_FIREBASE_API_KEY` |
| `authDomain` | `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN` |
| `projectId` | `NEXT_PUBLIC_FIREBASE_PROJECT_ID` |
| `storageBucket` | `NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET` |
| `messagingSenderId` | `NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID` |
| `appId` | `NEXT_PUBLIC_FIREBASE_APP_ID` |

### Admin (service account)

Project Settings → Service accounts → Generate new private key → downloads a JSON file.

| JSON key | Env variable |
|---------|-------------|
| `project_id` | `FIREBASE_ADMIN_PROJECT_ID` |
| `client_email` | `FIREBASE_ADMIN_CLIENT_EMAIL` |
| `private_key` | `FIREBASE_ADMIN_PRIVATE_KEY` |

Wrap `FIREBASE_ADMIN_PRIVATE_KEY` in double quotes; keep the literal `\n` newline escapes.

### Enable Auth + Firestore

- **Authentication** → Get started → enable **Email/Password**
- **Firestore Database** → Create database → **Start in test mode** → pick a region

---

## 4. Stripe

The original boilerplate gated dashboard access behind a Stripe subscription. For a single-instance personal install, this is **optional** — you can skip Stripe entirely and manually set your own user doc's `subscriptionStatus` to `active` in Firestore.

If you do want Stripe billing (e.g. you're productising Relay as a paid service):

1. Stripe Dashboard → Developers → API keys (Test mode ON)
2. Copy publishable + secret keys to `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` and `STRIPE_SECRET_KEY`
3. Stripe Dashboard → Product catalog → **+ Add product** → recurring price → save
4. Copy the Price ID (`price_…`) to `STRIPE_PRO_PRICE_ID`
5. In a separate terminal: `stripe login`, then `stripe listen --forward-to localhost:3000/api/webhooks/stripe`
6. Copy the printed `whsec_…` to `STRIPE_WEBHOOK_SECRET`

> **Note:** the auth middleware allowlists `/api/webhooks/*` and `/api/tools/*` so Stripe and Vapi webhooks reach their handlers without redirecting to login.

---

## 5. cal.com

The voice agent uses cal.com for slot availability and bookings. Cal.com handles all calendar integration (Google Calendar, Outlook, Apple), time-zone conversion, working-hours enforcement, and confirmation emails to the booker.

### API key

1. Sign in at [app.cal.com](https://app.cal.com)
2. Settings → Developer → **API keys** → **Add**
3. Give it a label (e.g. "Relay Voice Agent") and an expiry
4. Copy the generated key (starts with `cal_` or `cal_live_`) into `.env.local`:
   - `CALCOM_API_KEY`

### Event type ID

The agent books one event type — by default a 30-minute discovery consult.

1. cal.com → **Event types** → pick or create the event type the agent should book
2. Open the event type for editing — the browser URL contains the numeric id: `/event-types/<NUMBER>`
3. Copy that number into `.env.local`:
   - `CALCOM_EVENT_TYPE_ID`

If you create a new event type, set:
- **Title:** something descriptive (this becomes the booking title and the email subject)
- **Description:** shown to the booker
- **Duration:** 30 minutes (matches the agent's prompt; change both together if you want a different length)
- **Location:** Cal Video (default) or Google Meet / Zoom

### Working hours

cal.com → Availability → confirm the working hours the agent will offer. The agent only sees slots within these hours, so set them to match when you actually take meetings.

### Confirmation emails

Cal.com sends two emails by default for every booking — **no setup required**:
- An attendee confirmation email (with `.ics` calendar invite)
- A host notification email

Both are toggleable in the event type's **Workflows** tab. You can also clone and edit the templates there.

### Sanity-check the credentials

You can verify both env vars are correct without running the app. From a shell with `.env.local` sourced:

```bash
curl -s -H "Authorization: Bearer $CALCOM_API_KEY" \
  -H "cal-api-version: 2024-09-04" \
  "https://api.cal.com/v2/slots?eventTypeId=$CALCOM_EVENT_TYPE_ID&start=2099-01-01&end=2099-01-08&timeZone=UTC" \
  | head -c 200
```

A 200 response with a `data` field means the credentials work. A 401 means the API key is wrong; an empty `data` for a far-future date is fine.

---

## 6. Vapi

Vapi powers the voice agent — model, voice, transcription, telephony, and tool dispatch.

### API key + webhook secret

1. Sign in at [dashboard.vapi.ai](https://dashboard.vapi.ai)
2. Left sidebar → **API Keys**:
   - Copy the **private** key into `.env.local` as `VAPI_API_KEY` (server-side: dashboard calls list, server SDK)
   - Copy the **public** key into `.env.local` as `NEXT_PUBLIC_VAPI_PUBLIC_KEY` (in-browser voice widget on the Test Agent page)
3. Generate a shared secret for webhook authentication:
   ```bash
   node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
   ```
   Paste the output into `.env.local` as `VAPI_WEBHOOK_SECRET`

### Create the assistant

Vapi dashboard → **Assistants** → **New**.

- **Name:** anything (the demo uses "Riley")
- **Model:** any reliable function-calling model. **GPT-4o** or **Claude Sonnet** are good defaults; smaller models often skip tool calls or hallucinate confirmations
- **Voice:** any from the Voice tab
- **Transcriber:** Deepgram (default) works well for English
- **First message:** the line the agent says when it picks up. Example:
  > Thank you for calling Claude Consulting. This is Riley, your scheduling assistant. How may I help you today?
- **System prompt:** **paste the full template from [`docs/ASSISTANT_PROMPT.md`](docs/ASSISTANT_PROMPT.md).** This template is the result of testing — the *Turn-Taking Rules* and *Tool-Use Rules* sections are load-bearing. The doc explains what to customise (assistant name, company name, session description, pricing) and what to leave alone (the rule sections).

### Create the two tools

Vapi dashboard → **Tools** → **Create Tool** (Function type) — twice. Name them exactly:

- `check_availability`
- `book_meeting`

#### `check_availability` parameters

| Name | Type | Required | Description |
|------|------|----------|-------------|
| `startDate` | string | yes | ISO date (YYYY-MM-DD) to start checking from |
| `endDate` | string | no | ISO date to stop checking. Defaults to 7 days after `startDate` |
| `timeZone` | string | no | IANA tz (e.g. `Australia/Sydney`). Defaults to UTC |
| `duration` | number | no | Slot length in minutes |

#### `book_meeting` parameters

| Name | Type | Required | Description |
|------|------|----------|-------------|
| `start` | string | yes | Slot start time as ISO 8601. Must be the exact `start` value returned by `check_availability` |
| `name` | string | yes | Attendee's full name |
| `email` | string | yes | Attendee's email |
| `timeZone` | string | yes | Attendee's IANA tz |
| `notes` | string | no | One-line topic / goal for the meeting |

#### Server URL + auth header (per tool)

For each tool:

1. **Server URL** → the public URL of this app plus the matching route path:
   - `check_availability` → `<your-public-url>/api/tools/check-availability`
   - `book_meeting` → `<your-public-url>/api/tools/book-meeting`

   For local dev, `<your-public-url>` is your cloudflared tunnel hostname (Section 7). For production, your Vercel domain.

2. **HTTP Headers** → **Add Header**:
   - Name: `x-vapi-secret`
   - Value: the same string as `VAPI_WEBHOOK_SECRET` in `.env.local`

   This authenticates Vapi → your routes. Without it (or with a mismatch) the routes return 401 and the agent fails silently.

### Attach the tools to the assistant

Vapi → **Assistants** → your assistant → **Tools** section → toggle on both `check_availability` and `book_meeting`. Tools defined org-wide are not auto-attached.

### Assistant ID (for the in-browser Test Agent page)

While you're on the assistant page in Vapi, copy the assistant id from the URL — it's a UUID after `/assistants/`. Paste into `.env.local` as `NEXT_PUBLIC_VAPI_ASSISTANT_ID`.

This enables the **Test Agent** page in the dashboard (`/dashboard/test`), which lets you talk to the assistant directly through your browser microphone — same agent, same tools, but routed over WebRTC instead of a phone call. Useful for quick testing without dialing your Vapi number, and for live demos. Bookings made via the test page land in cal.com exactly the same as phone bookings.

If `NEXT_PUBLIC_VAPI_PUBLIC_KEY` or `NEXT_PUBLIC_VAPI_ASSISTANT_ID` are missing, the Test Agent page renders a clear "configuration needed" message instead of crashing.

### Phone number (optional)

Vapi → **Phone Numbers** → buy a number, assign the assistant to it. Inbound calls to that number will reach the assistant.

For web testing without buying a number, use the **Test** button on the assistant page in the dashboard.

---

## 7. Local webhook tunnel (cloudflared)

Vapi can't reach `localhost:3000` directly during development. Cloudflare's quick tunnel exposes your local server over HTTPS.

### Start the tunnel

```bash
cloudflared tunnel --url http://localhost:3000
```

cloudflared prints a hostname like `https://<random-words>.trycloudflare.com`. Open it in a browser — you should see your local dev landing page.

### Update Vapi tool Server URLs

After every tunnel restart, edit **both** tools in the Vapi dashboard:

- `check_availability` → `https://<your-tunnel>.trycloudflare.com/api/tools/check-availability`
- `book_meeting` → `https://<your-tunnel>.trycloudflare.com/api/tools/book-meeting`

> ⚠️ Quick tunnel URLs are **regenerated on every restart**. They also disconnect on flaky networks (mobile hotspots are a common offender). If you see the Vapi UI report "tool completed" but no booking lands in cal.com, the tunnel is the first place to look. See Troubleshooting below.

### Stable alternatives

For demos, training, or anything more durable than a debugging session, the quick tunnel will keep biting you. Better options:

- **Deploy to Vercel** (Section 9). Permanent URL, no tunnel, no flapping. Best option once you have something worth showing.
- **Named Cloudflare tunnel** with a real Cloudflare account: `cloudflared tunnel create relay-dev` plus a stable `*.your-domain.com` route. URL is permanent across restarts but still depends on your local network being up.
- **ngrok** with a reserved domain (paid plan).

---

## 8. Twilio *(in progress)*

Twilio handles SMS + WhatsApp messaging. Setup steps will be documented once the Twilio integration is wired up (see "Pending" in [CLAUDE.md](CLAUDE.md#pending)).

Expected env vars: `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_PHONE_NUMBER`, `TWILIO_WHATSAPP_NUMBER`, `TWILIO_WEBHOOK_AUTH_TOKEN`.

---

## 9. Run + Deploy

### Local

```bash
pnpm dev
```

In a second terminal:

```bash
cloudflared tunnel --url http://localhost:3000
```

Visit [http://localhost:3000](http://localhost:3000). Verify:
- Landing page loads (`/`)
- Theme toggle works
- `/signup` → `/login` → `/dashboard` flow works
- Stripe checkout reaches Stripe (if configured) — test card `4242 4242 4242 4242`

### Voice agent end-to-end test

Call your Vapi number (or use the dashboard's Test button) and ask the agent to book a consult. While the call is live, watch your `pnpm dev` terminal — you should see:

```
POST /api/tools/check-availability 200 in NNNms
[calcom] GET https://api.cal.com/v2/slots?...
[calcom] slots <- 200 (NNN bytes): {"data":{...}}
POST /api/tools/book-meeting 200 in NNNms
[calcom] POST /bookings -> {...}
[calcom] bookings <- 201 (NNN bytes): {"status":"success",...}
```

Then refresh **cal.com → Bookings → Upcoming**. The booking should appear with the attendee details the caller gave. Reload the Relay dashboard at `/dashboard` and you should see the call in **Recent calls** and the booking in **Upcoming bookings**.

Click into the call from the dashboard — you'll see the full transcript, recording playback, summary, and tool calls. Click into a booking row to find a "View call" button linking back to the originating call.

### Vercel

1. Push to GitHub
2. Import at [vercel.com](https://vercel.com)
3. Copy every `.env.local` variable into Vercel's Environment Variables
4. Update `NEXT_PUBLIC_APP_URL` to your Vercel domain
5. Deploy
6. **Update Vapi tool Server URLs** to your Vercel domain:
   - `check_availability` → `https://your-domain.vercel.app/api/tools/check-availability`
   - `book_meeting` → `https://your-domain.vercel.app/api/tools/book-meeting`
7. Stop running cloudflared (no longer needed)

For production webhooks:
- Stripe: Dashboard → Developers → Webhooks → Add endpoint pointing to `https://your-domain.vercel.app/api/webhooks/stripe`. Subscribe to `checkout.session.completed`, `customer.subscription.updated`, `customer.subscription.deleted`. Copy the new `whsec_` to `STRIPE_WEBHOOK_SECRET` in Vercel.

---

## 10. Customise for your own business

The boilerplate ships with **"Claude Consulting / Riley"** as the demo tenant — a fictional consulting business that books free 30-min discovery consults with software engineers exploring Claude Code. Replace it with your own brand by editing the files below. Nothing in the booking flow itself changes — only copy and config.

### Required edits

| What | Where |
|------|-------|
| **Voice agent name and identity** | [`docs/ASSISTANT_PROMPT.md`](docs/ASSISTANT_PROMPT.md) — paste the customised prompt into Vapi → Assistants → your assistant → System Prompt |
| **First message** spoken when call connects | Vapi → Assistants → your assistant → First message |
| **cal.com event type** | cal.com → Event Types → create one matching your business; update `CALCOM_EVENT_TYPE_ID` |
| **Landing page hero / features / FAQ copy** | [`src/components/landing/hero.tsx`](src/components/landing/hero.tsx), [`how-it-works.tsx`](src/components/landing/how-it-works.tsx), [`features.tsx`](src/components/landing/features.tsx), [`faq.tsx`](src/components/landing/faq.tsx), [`footer.tsx`](src/components/landing/footer.tsx) |
| **Page title / meta description** | [`src/app/layout.tsx`](src/app/layout.tsx) |
| **App name in sidebar / navbar** | [`src/components/dashboard/sidebar.tsx`](src/components/dashboard/sidebar.tsx) (renders "Relay") and [`src/components/landing/navbar.tsx`](src/components/landing/navbar.tsx) |
| **Brand colour / theme tokens** | [`src/app/globals.css`](src/app/globals.css) — adjust the `--primary`, `--ring`, etc. tokens at the top |

### Optional edits

| What | Where |
|------|-------|
| **Day-of-week labelling** in agent speech | [`src/lib/calcom/server.ts`](src/lib/calcom/server.ts) — pre-compute the day name in `formatSlots` if you want the agent to say "Friday June 12" instead of just "June 12" |
| **Multiple session types** (e.g. consult + workshop) | Add a second tool route under `src/app/api/tools/` mirroring `book-meeting`, then create a matching Vapi tool. Update the prompt's booking flow to ask which session the caller wants. |
| **Email confirmations to the host** with custom branding | Use the existing Firestore `mail` collection pattern in [`src/lib/firestore/mail.ts`](src/lib/firestore/mail.ts) — write a doc from the `book_meeting` route after a successful booking and the Firebase Trigger Email extension sends it via SendGrid |
| **Outbound calls** from the dashboard | Stub routes are in `src/app/api/calls/start/route.ts` — wire it up against the Vapi server SDK |

### Productising as a service

If you're forking this to **resell as a hosted service** (e.g. building voice agents for client businesses), the immediate pieces you'll want:

1. **Stripe billing** (Section 4) — gate dashboard access on subscription
2. **Multi-tenant Firestore schema** — currently single-tenant; you'll want `tenant_id` on most documents
3. **Per-client cal.com event types and Vapi assistants** — store the IDs on the user/tenant doc and read them dynamically rather than from env vars
4. **Onboarding flow** — guide new clients through connecting their cal.com and choosing a Vapi number

The boilerplate stops short of these intentionally — they're well-trodden patterns but adding them upfront would triple the surface area. Add them as you need them.

---

## Troubleshooting

### Tools

| Problem | Solution |
|---------|----------|
| `pnpm: command not found` | `npm install -g pnpm`, then restart the terminal |
| `git: command not found` | Install from [git-scm.com](https://git-scm.com/download/win), restart VS Code |
| `node: command not found` | Install LTS from [nodejs.org](https://nodejs.org), restart VS Code |
| `cloudflared: command not found` | `winget install Cloudflare.cloudflared` (Win) or `brew install cloudflared` (Mac), restart terminal |
| `stripe: command not found` | `winget install Stripe.StripeCLI` (Win) or `brew install stripe/stripe-cli/stripe` (Mac), restart terminal |

### Running the app

| Problem | Solution |
|---------|----------|
| `ERR_PNPM_NO_IMPORTER_MANIFEST_FOUND` | You're in the wrong folder — `cd` to the one with `package.json` |
| `Module not found` | Run `pnpm install` again |
| Blank page or console errors | Check `.env.local` — make sure every required value is filled in |
| Port 3000 in use | `pnpm dev -- -p 3001` |
| Hydration warning on dropdown menus | This is silenced in `src/components/ui/dropdown-menu.tsx` via `suppressHydrationWarning`. If you see it elsewhere, check that `<html>` in `layout.tsx` still has `suppressHydrationWarning` (needed for `next-themes`). |

### Firebase

| Problem | Solution |
|---------|----------|
| Auth not working | Verify Email/Password is enabled in Firebase Console |
| `FIREBASE_ADMIN_PRIVATE_KEY` errors | The value must be wrapped in double quotes in `.env.local` |
| Firestore permission denied | Database must be created in **test mode** (or rules updated) |

### Stripe

| Problem | Solution |
|---------|----------|
| Checkout doesn't redirect | All 4 Stripe env vars must be filled in correctly |
| Webhook 307s to `/login` | Should be fixed — middleware allowlists `/api/webhooks/*`. If still happening, redeploy. |
| Webhooks not received locally | `stripe listen` must be running in a separate terminal |

### Voice agent (Vapi + cal.com)

| Problem | Solution |
|---------|----------|
| Vapi UI says "tool completed" but no booking in cal.com | The Vapi UI marks any HTTP response (including 4xx error bodies) as "completed". Check the `pnpm dev` terminal for the actual route status. The agent will often confabulate a confirmation when the tool errored. |
| 502 Bad Gateway when Vapi calls a tool | cloudflared tunnel is down or `pnpm dev` isn't running. Check both terminals. The tunnel is especially flaky on mobile hotspots — switch to stable WiFi or deploy to Vercel. |
| Vapi tool URL works in browser but routes 404 from Vapi | The tool's Server URL is missing the `/api/tools/<name>` path. It must be the full route URL, not just the hostname. |
| Routes return 401 | `x-vapi-secret` header on the tool doesn't match `VAPI_WEBHOOK_SECRET` in `.env.local`. Both must be the same string. |
| Routes return 400 with "Expected tool-calls with name=..." | The Vapi tool name doesn't match what the route expects. Tool names are matched case-insensitively, but they must be one of `check_availability` or `book_meeting`. |
| cal.com returns empty `{"data":{}}` | The model sent a past date as `startDate`. The route clamps past dates to today automatically — if you're seeing empty data anyway, the date range is genuinely outside cal.com's working hours. Check **cal.com → Availability**. |
| `book_meeting` returns "That slot is in the past" | The model sent a `start` from before now. It should re-call `check_availability` and pick a fresh slot. Tighten the system prompt's tool-use rules if it persists. |
| Agent says "I've booked it" but no booking shows | The model is hallucinating a confirmation despite a tool error. Check `pnpm dev` logs for the actual `book_meeting` response. Tighten the system prompt with: *"Never confirm a booking unless `book_meeting` returned `success: true` with a `bookingUid` in this turn."* |
| Agent goes silent after a tool call | Voice models often skip narrating tool results. Add a rule to the system prompt: *"After a tool returns, your VERY NEXT SPOKEN TURN must read out the result. Never go silent after a tool call."* Also try a stronger model. |
| Agent uses dates from the wrong year (e.g. 2024) | Voice models pull "today's date" from training data. The route clamps past `startDate` to today server-side as a hard fix. For prompts, you can also add `Today's date is {{now}}.` at the top of the system prompt — Vapi will substitute the current date. |
| Wrong day-of-week labels (e.g. "Wednesday June 12" when June 12 is a Friday) | cal.com only returns dates; the model invents day names. Either accept this (the underlying date is correct) or update `formatSlots` in `lib/calcom/server.ts` to pre-compute the day name from the ISO date. |
| Tool calls land but cal.com returns auth error | `CALCOM_API_KEY` is wrong, expired, or scoped incorrectly. Generate a fresh key at cal.com → Settings → Developer → API keys. |
| `CALCOM_EVENT_TYPE_ID` not found | The id in `.env.local` doesn't match a real event type. Open the event type in cal.com and copy the number from the URL `/event-types/<NUMBER>`. |
| After tunnel restart, all tool calls fail | Quick tunnel URLs regenerate on every restart. Both tools' Server URLs in Vapi must be updated to the new hostname. The tunnel itself can also flap on unreliable networks — watch the cloudflared terminal during a call for `ERR` lines. |
| Dashboard cards show "Vapi not configured" / "cal.com not configured" | The relevant API key is missing or invalid in `.env.local`. The dashboard fails open — when an integration errors it shows a placeholder instead of crashing the page. Fix the env var and restart `pnpm dev`. |

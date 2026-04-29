# Relay — AI agent for voice, SMS, and WhatsApp

> ## 🚀 First-time setup (read this first if the user is setting up a fresh clone)
>
> If the user says any of:
> - "help me set this up"
> - "set up this project"
> - "configure this" / "configure Relay"
> - "I just cloned this, what do I do?"
> - "get this running"
> - or any close variation
>
> …then they are running this project for the first time. **Stop reading this file in order — jump to [Onboarding Guide](#onboarding-guide-for-claude-code) at the bottom and follow it phase-by-phase.** That guide is the canonical setup script: prerequisites → dependencies → `.env.local` → external services (Firebase, cal.com, Vapi) → local tunnel → end-to-end voice test. Don't try to infer setup steps from the architecture sections — they describe the codebase, not the setup procedure.
>
> Work through one phase at a time. After each phase, confirm with the user that the previous step worked before moving on. Ask the user to paste credentials when needed; do not invent values. If a step fails, diagnose before continuing — half-configured systems are harder to debug than fully-stuck ones.

## Project Overview

Relay is a self-hosted, open-source boilerplate for running an AI voice agent that books meetings on cal.com. Out of the box you get:

- A **Vapi-powered voice agent** that answers an inbound number, holds a natural booking conversation, checks calendar availability, and books real cal.com meetings.
- A **dashboard** at `/dashboard` showing recent calls, full transcripts with audio playback, and upcoming bookings — pulled live from Vapi and cal.com so you don't context-switch between three dashboards.
- All the auth/billing/UI scaffolding of a normal SaaS (Firebase Auth, optional Stripe gating, shadcn/ui, Tailwind v4, Vercel deploy).

The **example tenant is "Claude Consulting"** — a fictional consulting business that books free 30-minute discovery consults with AI engineers exploring Claude Code. Fork the repo and re-skin the assistant for your own business; the booking flow itself is generic.

> **Intended use:** clone, configure, and either (a) run as your own internal voice agent, or (b) productise it as a hosted service for clients. The boilerplate is intentionally single-tenant — multi-tenant turns this from a weekend project into a multi-month one.

### What's shipped

- **Voice agent** — Vapi assistant with `check_availability` and `book_meeting` tools wired to cal.com v2; production-ready, including server-side guardrails against the common voice-LLM failure modes (date hallucination, silent-after-tool, confabulated confirmations)
- **Dashboard pages** — overview with stat cards + recent activity, Calls list with filters, Call detail (transcript, recording playback, summary), Bookings list with cal.com deep-links + in-app cancel + reschedule, Test Agent page with in-browser voice chat (Vapi web SDK)
- **Auth** — Firebase email/password via `next-firebase-auth-edge` with cookie sessions
- **Stripe billing scaffolding** — optional, kept for productisation
- **Landing page** — hero, features, FAQ, footer; Inter font; subtle dot-grid background; dark/light/system theme

### Pending

- **Twilio integration** — SMS + WhatsApp messaging webhooks and outbound senders
- **Firestore schema for calls + messages** — currently the dashboard reads live from Vapi/cal.com on each request; persistence allows search, history, and offline analytics
- **Dashboard: Messages and Contacts pages** — depend on Twilio + Firestore schema above
- **Assistant management UI** — assistant config currently lives in the Vapi dashboard; an in-app editor would let non-developers tweak prompts
- **Multi-tenant entitlement gating** — single-tenant by default; productising as a paid service requires per-tenant data isolation

## Tech Stack

- **Framework:** Next.js 15 (App Router, Turbopack) with TypeScript
- **Auth:** Firebase Authentication (email/password; Google can be added)
- **Database:** Cloud Firestore
- **Voice agent:** Vapi (assistants, tools, telephony)
- **Booking:** cal.com v2 API (slots + bookings)
- **Messaging:** Twilio for SMS + WhatsApp *(planned — not yet wired)*
- **Payments:** Stripe Checkout + Subscriptions *(optional; kept from boilerplate for productisation)*
- **Email:** Firebase "Trigger Email from Firestore" extension (via SendGrid)
- **Styling:** Tailwind CSS v4 + shadcn/ui (Base UI primitives)
- **Typography:** Inter (sans) + JetBrains Mono via `next/font/google`
- **Deployment:** Vercel
- **Theme:** Dark/light/system mode via next-themes

## Project Structure

```
src/
  app/                              Next.js App Router
    (auth)/                         Login + signup pages
    (dashboard)/                    Protected dashboard
      dashboard/
        page.tsx                    Overview: stat cards + recent calls + upcoming bookings
        _components/                Co-located client components for the overview
        calls/
          page.tsx                  Calls list with date-range + type filters
          [id]/page.tsx             Call detail: transcript, recording, summary, tool calls
        bookings/
          page.tsx                  Bookings list with upcoming/past/cancelled tabs
          _components/cancel-button.tsx  Confirm-dialog cancel button
        test/
          page.tsx                  In-browser voice chat with the agent (Vapi web SDK)
        settings/                   (planned)
    (legal)/                        Terms + Privacy
    api/
      tools/
        check-availability/route.ts Vapi tool endpoint — cal.com slot lookup
        book-meeting/route.ts       Vapi tool endpoint — cal.com booking creation
      bookings/
        [uid]/cancel/route.ts       Cancel a booking via cal.com API
      webhooks/
        stripe/route.ts             Stripe events
        vapi/route.ts               Vapi call events (status, transcript, end-of-call report)
      assistants/                   Vapi assistant CRUD (planned)
      calls/start/                  Outbound-call trigger (planned)
      login/, logout/               next-firebase-auth-edge session cookies
  components/
    ui/                             shadcn/ui (Base UI primitives)
    auth/                           Login + signup forms
    landing/                        Hero, How-it-works, Features, FAQ, Footer
    dashboard/                      Sidebar, header
    providers.tsx                   ThemeProvider + AuthProvider
  lib/
    calcom/
      server.ts                     getCalcomAvailability, createCalcomBooking
      bookings.ts                   listCalcomBookings + formatters (dashboard)
    firebase/                       client.ts, admin.ts, auth.ts
    firestore/                      users.ts, mail.ts (welcome emails)
    stripe/                         server.ts, checkout.ts, webhooks.ts
    vapi/
      server.ts                     Vapi server SDK singleton
      signature.ts                  x-vapi-secret + HMAC verification
      tools.ts                      extractToolCall, toolResultResponse
      webhooks.ts                   Status, transcript, end-of-call handlers
      calls.ts                      listVapiCalls, getVapiCall + formatters (dashboard)
    utils.ts                        cn() class merger
  hooks/                            useAuth
  context/                          AuthContext
  types/                            firebase.ts type defs
  middleware.ts                     Auth middleware; allowlists /api/webhooks/* and /api/tools/*
docs/
  ASSISTANT_PROMPT.md               The voice agent's system prompt template (Riley) + customisation notes
public/                             Static assets
firestore.rules                     Firestore security rules
.env.example                        Reference env file
```

## Key Architecture

### Auth + middleware

- Firebase Client SDK ([`lib/firebase/client.ts`](src/lib/firebase/client.ts)) — browser only.
- Firebase Admin SDK ([`lib/firebase/admin.ts`](src/lib/firebase/admin.ts)) — server only (`server-only` guard).
- Auth via `next-firebase-auth-edge` — session cookie set by `/api/login`, read by `middleware.ts`.
- Middleware protects `/dashboard/*`, redirects unauthenticated requests to `/login`.
- **Webhooks and tool endpoints** (`/api/webhooks/*`, `/api/tools/*`) bypass auth — they POST without a session cookie and authenticate via shared-secret headers instead.

### Voice agent flow (Vapi → tools → cal.com)

1. Vapi assistant ("Riley" by default) receives a voice call. The assistant has two function tools attached: `check_availability` and `book_meeting`.
2. Each tool is configured in Vapi with:
   - **Server URL** pointing at this app's route — `<public-url>/api/tools/check-availability` or `/api/tools/book-meeting`
   - **`x-vapi-secret`** HTTP header containing the same string as `VAPI_WEBHOOK_SECRET` in `.env.local`
3. When the model decides to call a tool, Vapi POSTs a `tool-calls` message to the route. The route:
   - Verifies the `x-vapi-secret` header (HMAC fallback also supported) via [`lib/vapi/signature.ts`](src/lib/vapi/signature.ts)
   - Parses the tool-call envelope via `extractToolCall()` in [`lib/vapi/tools.ts`](src/lib/vapi/tools.ts) — handles both `toolCallList` and `toolCalls` shapes, and matches tool names case-insensitively
   - Calls the cal.com helper in [`lib/calcom/server.ts`](src/lib/calcom/server.ts) (`getCalcomAvailability` or `createCalcomBooking`)
   - Returns a `toolResultResponse(...)` envelope that Vapi forwards to the model

### Dashboard data fetching pattern

The dashboard pages are **server components** that fetch live data from Vapi + cal.com on each request, with a `safeFetch` wrapper so a misconfigured integration shows a "not configured" placeholder instead of crashing the page.

- [`lib/vapi/calls.ts`](src/lib/vapi/calls.ts) — `listVapiCalls`, `getVapiCall`, plus formatters (`formatCallDuration`, `getCallerLabel`, `getCallTranscriptMessages`)
- [`lib/calcom/bookings.ts`](src/lib/calcom/bookings.ts) — `listCalcomBookings`, formatters (`formatBookingTime`, `getPrimaryAttendee`)
- The Bookings page also uses `listVapiCalls` to **match each booking back to its originating call** (heuristic: same attendee email mentioned in transcript + ended within 30 min before booking creation). Provides a "View call" button on bookings made by the agent.

### Important guardrails in the tool routes

These exist because voice models reliably misbehave without them:

- `check_availability` **clamps `startDate` to today** if the model sends a past date or omits it. Voice models hallucinate "today's date" from training data — without this clamp, cal.com returns empty data and the agent invents fake slots.
- `book_meeting` **rejects past `start` values** with a clear error string instructing the model to re-call `check_availability`. Otherwise cal.com returns a less actionable error and the agent gets stuck.
- Both routes log incoming Vapi payloads and outgoing cal.com requests/responses to stdout (search for `[calcom]`, `[check_availability]`, `[book_meeting]` in `pnpm dev` output or Vercel logs). Useful for debugging.

## Commands

- `pnpm dev` — Start dev server (Turbopack)
- `pnpm build` — Production build
- `pnpm start` — Start production server
- `pnpm lint` — Run ESLint
- `pnpm format` — Run Prettier

## Environment Variables

All secrets and configuration live in `.env.local` (git-ignored). [`.env.example`](.env.example) is the committed reference. See [SETUP.md](SETUP.md) for what each variable is and where to find it.

Key voice-agent vars:

- `VAPI_API_KEY` — Vapi private API key (server-side actions on Vapi; powers the dashboard's calls list)
- `VAPI_WEBHOOK_SECRET` — shared secret; must match the `x-vapi-secret` header configured on each Vapi tool
- `NEXT_PUBLIC_VAPI_PUBLIC_KEY` — Vapi public API key (in-browser SDK; used by the Test Agent page)
- `NEXT_PUBLIC_VAPI_ASSISTANT_ID` — assistant id used by the Test Agent page
- `CALCOM_API_KEY` — cal.com personal access token (begins with `cal_` or `cal_live_`)
- `CALCOM_EVENT_TYPE_ID` — numeric id of the cal.com event type the agent books

## Conventions

- Client components use `"use client"`; server-only modules use `import "server-only"`
- shadcn/ui components in `src/components/ui/`; feature components grouped by domain
- All imports use the `@/` path alias
- Use `cn()` from `lib/utils` for conditional class merging
- Add new shadcn components: `pnpm dlx shadcn@latest add <component-name>`
- Add new Vapi tools: mirror the existing two — verify signature, parse via `extractToolCall`, return via `toolResultResponse`
- Webhook routes always use `getAdminDb()` (firebase-admin) for writes, never the client SDK

## Voice-agent gotchas (read before debugging)

These bit hard during initial setup. Knowing them saves hours.

1. **Cloudflare quick tunnels (`trycloudflare.com`) are ephemeral.** The hostname regenerates on every `cloudflared tunnel --url` restart, and the tunnel can disconnect on flaky networks (especially mobile hotspots). After any restart, **both** Vapi tool Server URLs must be updated in the Vapi dashboard. For a stable demo, deploy to Vercel or use a named Cloudflare tunnel.
2. **Vapi sends tool-calls with a nested `function.{name,arguments}` shape**, not flat `{name,parameters}`. The parser in `lib/vapi/tools.ts` handles both — don't simplify it back to "name at top level" or every call returns 400.
3. **Vapi tool names are case-sensitive in the dashboard but the model sometimes uses different casing.** The parser matches case-insensitively for that reason.
4. **Voice LLMs hallucinate "today's date"** — they often pick a date from their training data (e.g. 2024 even when it's 2026). Server-side clamping in `check_availability` is the robust fix; relying on prompt-only "use today's date" instructions is not enough.
5. **Each Vapi tool has its own Server URL.** Updating the assistant's general Server URL does *not* update per-tool URLs. After tunnel restarts, every tool's URL needs updating.
6. **The `x-vapi-secret` header must be configured per-tool** in the Vapi dashboard (Tools → tool → HTTP Headers) and must match `VAPI_WEBHOOK_SECRET` in `.env.local`. Mismatch → routes return 401 silently and the agent confabulates.
7. **The agent's system prompt must explicitly tell it to narrate tool results aloud.** Voice models often go silent after a successful tool call. The "Tool-Use Rules" section in [docs/ASSISTANT_PROMPT.md](docs/ASSISTANT_PROMPT.md) enforces this — don't water it down.
8. **Vapi's UI marks any HTTP response (including 4xx errors) as "tool completed".** A "completed" status in the Vapi UI does not mean success. Always verify against `pnpm dev` logs and cal.com Bookings.
9. **Hydration warnings on Base UI dropdown triggers under React 19** — Base UI generates `useId`-based ARIA IDs that can differ between SSR and client hydration. The dropdown wrapper in `src/components/ui/dropdown-menu.tsx` includes `suppressHydrationWarning` to silence this. The IDs are framework-internal; functionality is unaffected.

## Common Tasks

- **Add a page:** Create folder in `src/app/` following App Router conventions
- **Add a Firestore collection:** Add types in `types/firebase.ts`, helpers in `lib/firestore/`
- **Protect a route:** Add path pattern to `middleware.ts` (note: `/api/webhooks/*` and `/api/tools/*` are intentionally public)
- **Add a Vapi tool:** Create `src/app/api/tools/<name>/route.ts` mirroring the existing two; verify signature, parse via `extractToolCall`, return via `toolResultResponse`. Then create the matching tool in the Vapi dashboard with the route URL and `x-vapi-secret` header.
- **Customise the voice agent for a different business:** edit the system prompt template in [docs/ASSISTANT_PROMPT.md](docs/ASSISTANT_PROMPT.md). The customisation guidance is in the doc.
- **Add a shadcn component:** `pnpm dlx shadcn@latest add <name>`

## Re-skinning for your own business

The boilerplate ships with "Claude Consulting / Riley" as the demo tenant. To re-skin:

1. **Landing page copy** — edit `src/components/landing/{hero,how-it-works,features,faq,footer}.tsx`. Search for "Claude Consulting" and "Relay" and replace.
2. **App metadata** — `src/app/layout.tsx` (`title`, `description`).
3. **Voice agent system prompt** — follow the customisation guide in [docs/ASSISTANT_PROMPT.md](docs/ASSISTANT_PROMPT.md). At minimum: assistant name, company name, what your company does, session description.
4. **cal.com event type** — create the event type that matches your business in cal.com → Event Types, and update `CALCOM_EVENT_TYPE_ID` in `.env.local`.
5. **First message in Vapi** — Vapi → Assistants → your assistant → First message. The greeting heard when the call connects.
6. **Brand colours / logo** — `src/app/globals.css` (oklch tokens) and `src/components/landing/navbar.tsx`.

The booking flow, dashboard pages, tool routes, and gotchas all stay the same regardless of which business you're re-skinning to.

---

## Onboarding Guide (for Claude Code)

When a user asks for help setting up this project, follow the procedure below. This is designed for someone who has VS Code + the Claude Code extension installed and a fresh clone of the repo open.

### How to use this guide

- **Work one phase at a time.** Don't rush ahead — each phase depends on the previous one.
- **Verify before moving on.** Each phase ends with a ✅ checkpoint. Run the check, confirm it passes, then continue.
- **Ask the user for credentials, don't invent them.** When a service needs an API key, walk the user to where they get it and have them paste it back to you. Never write a placeholder or example value into `.env.local`.
- **If a step fails, diagnose first.** A misconfigured Firebase or stale Vapi tool URL is much harder to debug after you've layered three more phases on top. Stop, look at the error, fix it, re-verify, then proceed.
- **Read [SETUP.md](SETUP.md) for the long form.** This guide is the script; SETUP.md is the encyclopaedia. If a user wants more detail on any phase, point them there.

The phases are numbered in the order they must be done:

1. Prerequisites (CLI tools)
2. Dependencies (`pnpm install`)
3. `.env.local` configuration (Firebase → cal.com → Vapi)
4. Local webhook tunnel (cloudflared) + Vapi tool URLs
5. End-to-end verification (place a real test call)

### Phase 1: Check Prerequisites

Run these checks in parallel and report what's installed vs missing:

1. `git --version` — Git
2. `node --version` — Node.js (need v20+)
3. `pnpm --version` — pnpm
4. `cloudflared --version` — needed for local Vapi webhook testing
5. `stripe --version` — only needed if Stripe is being wired up

For anything missing:
- **Git:** [git-scm.com/download/win](https://git-scm.com/download/win) — installer with defaults
- **Node.js:** [nodejs.org](https://nodejs.org) — LTS installer with defaults
- **pnpm:** install for them: `npm install -g pnpm`
- **cloudflared:** install for them: `winget install Cloudflare.cloudflared` (Win) or `brew install cloudflared` (Mac)
- **Stripe CLI:** `winget install Stripe.StripeCLI` (Win) or `brew install stripe/stripe-cli/stripe` (Mac)

After installing Git or Node.js, remind the user to close and reopen the VS Code terminal so PATH refreshes, then re-run the check.

**✅ Phase 1 checkpoint:** `git`, `node` (v20+), `pnpm`, and `cloudflared` all return version numbers. Stripe CLI is optional unless they want billing.

### Phase 2: Install Dependencies

1. `pnpm install` from the project root
2. Verify `node_modules` was created

**✅ Phase 2 checkpoint:** `node_modules/` exists and `pnpm install` exited without errors.

### Phase 3: Configure Environment

1. If `.env.local` does not exist, copy `.env.example` to `.env.local`
2. Generate cookie secrets: run `node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"` twice; write the values to `COOKIE_SECRET_CURRENT` and `COOKIE_SECRET_PREVIOUS`
3. Set `NEXT_PUBLIC_APP_URL=http://localhost:3000`

Then guide the user through each external service.

#### Firebase Client SDK

Tell the user:

> Go to https://console.firebase.google.com and create a project (or use an existing one). Then go to Project Settings > Your apps and click the web icon (`</>`) to register a web app. You'll see a `firebaseConfig` object — paste the whole object here and I'll extract the values.

When they paste, extract these into `.env.local`:
- `NEXT_PUBLIC_FIREBASE_API_KEY`
- `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN`
- `NEXT_PUBLIC_FIREBASE_PROJECT_ID`
- `NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET`
- `NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID`
- `NEXT_PUBLIC_FIREBASE_APP_ID`

#### Firebase Admin SDK

Tell the user:

> In Firebase Console, go to Project Settings > Service accounts. Click "Generate new private key" — this downloads a JSON file. Open it and paste the contents here.

Extract into `.env.local`:
- `FIREBASE_ADMIN_PROJECT_ID` (from `project_id`)
- `FIREBASE_ADMIN_CLIENT_EMAIL` (from `client_email`)
- `FIREBASE_ADMIN_PRIVATE_KEY` (from `private_key` — wrap in double quotes, keep `\n` escapes)

Also remind them:

> Make sure Authentication is enabled in Firebase Console (Authentication > Sign-in method > Email/Password). Also create a Firestore Database (Firestore Database > Create database > Start in test mode).

#### Stripe (optional for single-instance use)

For a personal install, Stripe gating is optional. Tell the user they can skip it if they're not productising Relay as a paid SaaS. If they want to enable billing, point them to [SETUP.md §4](SETUP.md#4-stripe).

#### cal.com

Tell the user:

> Go to https://app.cal.com and sign in (or sign up). Settings > Developer > API keys > Add. Give it a label like "Relay Voice Agent" and an expiry. Copy the key (starts with `cal_` or `cal_live_`) and paste it here.

Write into `.env.local`:
- `CALCOM_API_KEY`

> Now go to Event Types and create a 30-minute event type for the consult the agent will book (or use an existing one). Open the event type for editing — the URL contains the numeric event type id (`/event-types/<NUMBER>`). Paste that number here.

Write into `.env.local`:
- `CALCOM_EVENT_TYPE_ID`

Tell the user to confirm working hours in cal.com → Availability before testing — the agent will only book within configured hours.

#### Vapi

Tell the user:

> Go to https://dashboard.vapi.ai and sign in (or sign up). Open API Keys (left sidebar) and copy your **private** key — paste it here.

Write into `.env.local`:
- `VAPI_API_KEY`

> Now generate a webhook shared secret. Run this:
> `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`
> Paste the output here.

Write into `.env.local`:
- `VAPI_WEBHOOK_SECRET`

Then guide them through Vapi dashboard configuration:

1. **Create the assistant.** Vapi → Assistants → New. Name it (e.g. "Riley"). Pick a model — recommend GPT-4o or Claude Sonnet for reliability; smaller models often skip tool calls or hallucinate confirmations. Pick a voice. The transcriber default (Deepgram) works for English.
2. **Set the System Prompt** to the template in [docs/ASSISTANT_PROMPT.md](docs/ASSISTANT_PROMPT.md). If the user is re-skinning for their own business, walk them through the customisation table at the bottom of that doc.
3. **Set the First message** (the line spoken when the call connects). The doc has a starter; encourage the user to make it their own.
4. **Create the two tools.** Vapi → Tools → Create Tool (Function type) — twice. Name them exactly `check_availability` and `book_meeting`. Add the parameters listed in [SETUP.md §6](SETUP.md#6-vapi).
5. **Set each tool's Server URL** — for local dev, the Cloudflare tunnel hostname plus the route path (Phase 4 below). For production, your Vercel URL.
6. **Add the `x-vapi-secret` HTTP header** on each tool with the value of `VAPI_WEBHOOK_SECRET`.
7. **Attach both tools to the assistant.** Vapi → Assistants → your assistant → Tools section → toggle on `check_availability` and `book_meeting`.
8. **(Optional) Buy a phone number** in Vapi → Phone Numbers and assign your assistant to it. Without one, you can still test using the **Test** button on the assistant page.

**✅ Phase 3 checkpoint:** Run this command for the user — it reads `.env.local` directly and reports any missing required vars:
```bash
node -e "const f=require('fs').readFileSync('.env.local','utf8'); const have=Object.fromEntries(f.split('\n').filter(l=>l&&!l.startsWith('#')&&l.includes('=')).map(l=>{const i=l.indexOf('=');return [l.slice(0,i).trim(),l.slice(i+1).trim()]})); const need=['NEXT_PUBLIC_FIREBASE_API_KEY','NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN','NEXT_PUBLIC_FIREBASE_PROJECT_ID','FIREBASE_ADMIN_PROJECT_ID','FIREBASE_ADMIN_CLIENT_EMAIL','FIREBASE_ADMIN_PRIVATE_KEY','CALCOM_API_KEY','CALCOM_EVENT_TYPE_ID','VAPI_API_KEY','VAPI_WEBHOOK_SECRET','COOKIE_SECRET_CURRENT','COOKIE_SECRET_PREVIOUS','NEXT_PUBLIC_APP_URL']; const missing=need.filter(k=>!have[k]); console.log(missing.length?'MISSING: '+missing.join(', '):'OK — all required vars set')"
```
It should print `OK — all required vars set`. If it prints `MISSING: ...`, fill those values before continuing. Also confirm in the Vapi dashboard that both tools (`check_availability`, `book_meeting`) are toggled on for the assistant.

`NEXT_PUBLIC_VAPI_PUBLIC_KEY` and `NEXT_PUBLIC_VAPI_ASSISTANT_ID` are technically optional — they only enable the **Test Agent** page (in-browser voice chat). Suggest adding them anyway since they're a free Vapi feature and useful for quick testing without dialing the phone number.

### Phase 4: Local webhook tunnel (cloudflared)

Vapi can't reach `localhost:3000` directly. Set up a tunnel:

1. In one terminal: `pnpm dev`
2. In a second terminal: `cloudflared tunnel --url http://localhost:3000`
3. cloudflared prints a URL like `https://<random-words>.trycloudflare.com`. Open it in a browser to confirm it serves your local dev page.
4. In the Vapi dashboard, edit each tool's Server URL to point at the tunnel:
   - `check_availability` → `https://<your-tunnel>.trycloudflare.com/api/tools/check-availability`
   - `book_meeting` → `https://<your-tunnel>.trycloudflare.com/api/tools/book-meeting`
5. Save.

> ⚠️ Cloudflare quick tunnel URLs **regenerate on every restart**. After any cloudflared restart, both Vapi tool Server URLs must be updated. For a stable URL, see [SETUP.md §7](SETUP.md#7-local-webhook-tunnel-cloudflared) for named-tunnel or Vercel-deployment instructions.

**✅ Phase 4 checkpoint:** Open the tunnel URL in a browser — you should see the Relay landing page (NOT a 502 / "unable to reach origin" page). Both tool Server URLs in Vapi end with `/api/tools/check-availability` and `/api/tools/book-meeting` respectively (verify the path is included, not just the hostname).

### Phase 5: Run + verify

1. `pnpm dev` is already running from Phase 4
2. Open [http://localhost:3000](http://localhost:3000) — landing page should load
3. `/signup` → `/login` → `/dashboard` flow should work; the dashboard cards may say "Vapi not configured" / "cal.com not configured" until both services are wired
4. **Voice agent end-to-end test:** call your Vapi number (or use the dashboard's Test button) and ask the agent to book a consult. Watch the `pnpm dev` terminal — you should see lines like:
   - `POST /api/tools/check-availability 200`
   - `[calcom] GET https://api.cal.com/v2/slots?...`
   - `[calcom] slots <- 200 (...): {...}`
   - `POST /api/tools/book-meeting 200`
   - `[calcom] bookings <- 201 (...): {...}`
5. Refresh **cal.com → Bookings → Upcoming**. The booking should appear with the attendee details the caller gave.
6. Reload `/dashboard` in the app — the Calls and Upcoming bookings cards should now show counts and rows.

**✅ Phase 5 checkpoint (the big one):** End-to-end voice booking succeeded. The booking is in cal.com, the call is in `/dashboard/calls`, and the dashboard cards are populated. **Setup is complete** — the user can now place real calls, customise the assistant prompt for their business (see [docs/ASSISTANT_PROMPT.md](docs/ASSISTANT_PROMPT.md)), and deploy to Vercel when ready (see [SETUP.md §9](SETUP.md#9-run--deploy)).

### Common setup failures (and how to recover)

If a phase checkpoint fails, here's the fast path to diagnose:

| Symptom | Most likely cause | Fix |
|---------|-------------------|-----|
| Phase 3 check prints `MISSING: ...` | Forgot to paste a credential, or pasted into wrong file | Open `.env.local`, fill in the listed keys, re-run the check |
| Tunnel URL shows 502 in browser | `pnpm dev` not running OR cloudflared can't reach localhost:3000 | Start `pnpm dev` in another terminal; confirm port 3000 is free |
| Phase 5 call: `POST /api/tools/* 401` in dev logs | `x-vapi-secret` header on Vapi tool doesn't match `VAPI_WEBHOOK_SECRET` | Copy the value from `.env.local` into the tool's HTTP Headers exactly |
| Phase 5 call: `POST /api/tools/* 400` with `Expected tool-calls with name=...` | Wrong tool name in Vapi (must be `check_availability` or `book_meeting`) | Rename the tool in Vapi |
| Phase 5 call: agent says "I've booked it" but cal.com is empty | Tool URL is wrong (missing `/api/tools/<name>` path) OR tunnel disconnected mid-call | Re-check tool Server URLs include the full path; watch the cloudflared terminal during the call for `ERR` lines |
| Phase 5 call: cal.com returns empty `data: {}` | `CALCOM_EVENT_TYPE_ID` doesn't match a real event type, OR working hours don't cover the next 7 days | Verify event-type ID from cal.com URL; check cal.com → Availability |

For the full troubleshooting matrix, see [SETUP.md → Troubleshooting](SETUP.md#troubleshooting).

### Troubleshooting

See the Troubleshooting section of [SETUP.md](SETUP.md#troubleshooting) for common voice-agent issues (stale tunnel, model hallucinating dates, agent goes silent after tool, signature mismatch, etc.).

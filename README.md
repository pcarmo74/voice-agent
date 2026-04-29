# Relay — AI agent for voice, SMS, and WhatsApp

Self-hosted, open-source boilerplate for an AI voice agent that books real meetings on cal.com — with a built-in dashboard that surfaces calls, transcripts, recordings, and bookings in one place.

Out of the box you get:

- A **Vapi-powered voice agent** that answers an inbound number, holds a natural booking conversation, checks calendar availability, and creates real cal.com bookings
- A **dashboard** showing recent calls (with full transcripts and audio playback) and upcoming bookings — pulled live from Vapi and cal.com
- All the SaaS scaffolding (Firebase Auth, optional Stripe billing, Tailwind v4 + shadcn/ui, Vercel deploy)
- A **working starter prompt** for the voice agent in [`docs/ASSISTANT_PROMPT.md`](docs/ASSISTANT_PROMPT.md), with customisation guidance for re-skinning to your own business

The example tenant is "Claude Consulting" (a fictional consulting business that books 30-minute discovery consults). Fork it and re-skin for your own business or productise as a service for clients.

> **Status:** Voice agent + cal.com booking + dashboard (calls, transcripts, bookings) is production-ready. Twilio messaging, contacts, and an in-app assistant manager are pending — see [CLAUDE.md](CLAUDE.md#whats-shipped) for the full status.

## Tech Stack

- **Next.js 15** — App Router, TypeScript, Server Actions, Turbopack
- **Firebase** — Authentication (email/password) + Cloud Firestore
- **Vapi** — AI voice agent platform (assistants, tools, telephony)
- **cal.com** — calendar availability + bookings (v2 API)
- **Stripe** — Subscription gating *(optional; for productisation)*
- **Twilio** — SMS + WhatsApp messaging *(integration in progress)*
- **Tailwind CSS v4** + **shadcn/ui** + **Inter** font — themeable UI with dark/light/system mode
- **Vercel** — Deployment target

## Prerequisites

- Node.js 20+
- pnpm (`npm install -g pnpm`)
- A [Firebase](https://console.firebase.google.com) project (Auth + Firestore)
- A [cal.com](https://app.cal.com) account with an event type to book against
- A [Vapi](https://dashboard.vapi.ai) account (free tier works for testing)
- `cloudflared` for local Vapi webhook testing — `winget install Cloudflare.cloudflared` (Win) or `brew install cloudflared` (Mac)
- A Stripe account *(optional, only if you want billing)*

## Getting Started

The fastest path is to use **Claude Code** (the AI assistant in VS Code). Open the project, ask "help me set up this project", and Claude reads [`CLAUDE.md`](CLAUDE.md) and walks you through every external service interactively.

For manual setup:

```bash
git clone <your-repo-url>
cd ai-voice-agent
pnpm install
cp .env.example .env.local
```

Fill in `.env.local` — see [`SETUP.md`](SETUP.md) for where each value comes from.

```bash
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000).

For voice-agent end-to-end testing you'll also need a tunnel so Vapi can reach your local server:

```bash
cloudflared tunnel --url http://localhost:3000
```

See [SETUP.md §7](SETUP.md#7-local-webhook-tunnel-cloudflared) for the full Vapi tool wiring.

## Documentation

- **[CLAUDE.md](CLAUDE.md)** — architecture, conventions, and the AI-assisted onboarding guide
- **[SETUP.md](SETUP.md)** — step-by-step manual setup, deployment, customisation, and full troubleshooting
- **[docs/ASSISTANT_PROMPT.md](docs/ASSISTANT_PROMPT.md)** — the voice agent's system prompt template + customisation notes for re-skinning

## Available Scripts

| Command | Description |
|---------|-------------|
| `pnpm dev` | Start dev server with Turbopack |
| `pnpm build` | Create production build |
| `pnpm start` | Start production server |
| `pnpm lint` | Run ESLint |
| `pnpm format` | Format code with Prettier |

## Project Structure

```
src/
├── app/
│   ├── (auth)/                 # Login + signup pages
│   ├── (dashboard)/            # Protected dashboard
│   │   └── dashboard/
│   │       ├── page.tsx        # Overview: stat cards + recent calls + upcoming bookings
│   │       ├── calls/          # Calls list + detail (transcript, recording, summary)
│   │       └── bookings/       # Bookings list with cal.com deep-links
│   ├── (legal)/                # Terms + Privacy pages
│   └── api/
│       ├── tools/              # Vapi tool endpoints (check-availability, book-meeting)
│       └── webhooks/           # Stripe + Vapi webhook handlers
├── components/                 # UI, landing, dashboard, auth
├── lib/
│   ├── calcom/                 # cal.com API helpers (slots, bookings)
│   ├── vapi/                   # Vapi tool parser + signature + dashboard data fetching
│   ├── firebase/, firestore/, stripe/
│   └── utils.ts
├── hooks/, context/, types/
└── middleware.ts               # Auth route protection (webhook + tool paths allowlisted)

docs/
└── ASSISTANT_PROMPT.md         # Voice agent system prompt template
```

## Voice agent flow (in 60 seconds)

1. Caller dials your Vapi number
2. Vapi assistant answers with a configured first message
3. The model holds a natural conversation following the system prompt's booking flow
4. When the model needs availability, it calls the `check_availability` tool — Vapi POSTs to `/api/tools/check-availability` with an `x-vapi-secret` header → the route hits cal.com and returns slots
5. Model reads slots aloud, caller picks one
6. Model collects name + email + goal, calls `book_meeting` — Vapi POSTs to `/api/tools/book-meeting` → cal.com creates the booking → confirmation email goes to the caller (cal.com handles this by default)
7. Call hangs up; the booking shows up in your dashboard at `/dashboard/bookings` and the call (with full transcript + recording) at `/dashboard/calls/<id>`

The two routes have **server-side guardrails** that prevent common voice-LLM failure modes — past dates get clamped to today, past `start` values are rejected with helpful error strings. Detailed reasoning lives in [CLAUDE.md → Voice-agent gotchas](CLAUDE.md#voice-agent-gotchas-read-before-debugging).

## Deployment to Vercel

1. Push your repo to GitHub
2. Import the repo at [vercel.com](https://vercel.com)
3. Copy every variable from `.env.local` into Vercel's Environment Variables
4. Set `NEXT_PUBLIC_APP_URL` to your Vercel domain
5. Deploy
6. **Update the Vapi tool Server URLs** to your Vercel domain (was the cloudflared tunnel during dev)
7. Stop running cloudflared — no longer needed

For `FIREBASE_ADMIN_PRIVATE_KEY` on Vercel: paste the full key including the `-----BEGIN/END PRIVATE KEY-----` markers; Vercel handles newlines automatically.

## Re-skinning for your own business

The boilerplate ships with "Claude Consulting / Riley" as the demo tenant. To make it yours, see [SETUP.md §10 — Customise for your own business](SETUP.md#10-customise-for-your-own-business). The booking flow itself is generic; the customisation is mostly copy and the assistant prompt.

## License

MIT

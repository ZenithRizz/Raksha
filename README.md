# Raksha

Raksha is a calm, zero-permission scam coach for Indian families: check suspicious content, get guided help during a call, practice in the Scam Dojo, and recover quickly if money has already moved.

## What ships today

This Next.js app (installable as a PWA) covers the core product loop:

- **Check It:** a suspicion checker backed by a deterministic red-flag rule engine, with an optional server-side LLM layer that can only *escalate* the verdict, never soften it.
- **Check This Call:** one-question-at-a-time live-call checklist with a critical-risk hang-up path.
- **Scam Dojo:** labelled practice drills with belt progress.
- **Golden Hour:** recovery checklist (bank, 1930, cybercrime portal) that keeps working offline once the app has loaded.
- **Family Circle:** transparent guardian connection showing metadata-only alerts. "Add a family member" takes an email or Indian mobile number, stores a pending invite, emails/texts the join link (email via Brevo's free tier; SMS via an open-source Android SMS gateway — see `.env.local.example`), and always shows a "Copy link" fallback. (The invite-acceptance flow and safety-alert delivery are still stubs.)
- **Accounts & profile:** Google sign-in via Supabase, with a profile row and opt-in, auto-expiring (24h) usage metadata.

The app requests no device permissions. It never reads calls, contacts, messages, or the microphone.

## Setup

1. `cp .env.local.example .env.local` and fill in the values.
2. In the Supabase dashboard → SQL Editor, run [`supabase/schema.sql`](supabase/schema.sql). It creates the tables, row-level security policies, and the 24-hour retention job (needs the `pg_cron` extension).
3. Add Google as an auth provider in Supabase and set the redirect URL to your origin.

## Run locally

```bash
npm install
npm run dev
```

Open `http://localhost:3000`. (The service worker only registers in production builds.)

## Build

```bash
npm run build
```

## Security

The `/api/analyze` endpoint runs server-side only, requires a valid Supabase session when Supabase is configured, and is rate-limited per IP. See [SECURITY.md](SECURITY.md) for the privacy architecture and threat model.

AI-assisted development is disclosed for this hackathon build.

# Raksha

<div align="left">
  <img src="https://img.shields.io/badge/Framework-Next.js-000000?style=for-the-badge&logo=next.js" alt="Next.js" />
  <img src="https://img.shields.io/badge/Database-Supabase-3ECF8E?style=for-the-badge&logo=supabase" alt="Supabase" />
  <img src="https://img.shields.io/badge/AI-OpenRouter-FF6B6B?style=for-the-badge" alt="OpenRouter" />
  <img src="https://img.shields.io/badge/Auth-Google-4285F4?style=for-the-badge&logo=google" alt="Google" />
</div>

# Raksha 
Raksha is a privacy-first AI safety companion that protects elderly users from phone- and message-based scams by instantly checking suspicious texts, calls, and messages without ever accessing personal data. It combines real-time scam detection, live-call guidance, and gamified training to help seniors and families recognise and avoid fraud before it happens.

## Live Demo

Explore the app here: [raksha-mu-five.vercel.app](https://raksha-mu-five.vercel.app)

## Overview

Raksha is a privacy-first product designed to help families respond confidently to scams without giving away device permissions or personal data. It blends a fast local rule engine with optional server-side AI escalation, a guided call coach, safety-circle invites, and recovery steps for urgent cases.

### What ships today

- **Check It:** a suspicion checker with a deterministic red-flag engine and optional AI escalation.
- **Check This Call:** one-question-at-a-time coaching with a high-risk hang-up path.
- **Scam Dojo:** short practice drills that build confidence over time.
- **Golden Hour:** emergency recovery checklist for bank, 1930, and cybercrime reporting.
- **Family Circle:** transparent shared alerts with private invite links and copy-link fallback.
- **Accounts & profile:** Google sign-in with Supabase, profile setup, and usage metadata retention.

The app requests no device permissions. It never reads calls, contacts, messages, or the microphone.

## Setup

1. Create a local environment file with your Supabase and app values.
2. Run the SQL migration in [supabase/schema.sql](supabase/schema.sql).
3. Enable Google auth in Supabase and add your Vercel redirect URL.

## Run locally

```bash
npm install
npm run dev
```

Open `http://localhost:3000`.

## Build

```bash
npm run build
```

## Security

See [SECURITY.md](SECURITY.md) for the privacy architecture and threat model.

## Tech stack

- Next.js
- Supabase
- Google OAuth
- OpenRouter
- Vercel
- TypeScript

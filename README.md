# Raksha

Raksha is a calm, zero-permission scam coach for Indian families: check suspicious content, get guided help during a call, practice in the Scam Dojo, and recover quickly if money has already moved.

## Demo MVP

This Next.js PWA currently ships a polished client-first demo for the core product loop:

- **Check It:** seeded SBI KYC scam analysis with clear red flags, coaching, and escalation links.
- **Check This Call:** one-question-at-a-time live-call checklist with a critical-risk hang-up path.
- **Scam Dojo:** a labeled practice drill with resilience score and belt progress.
- **Golden Hour:** offline-friendly recovery checklist with bank, 1930, and cybercrime portal links.
- **Family Circle:** transparent guardian connection showing metadata-only alerts.

The demo uses local state and does not request device permissions. Backend analysis, authentication, email alerts, and Postgres persistence are planned integration points for the deployed build.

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

AI-assisted development is disclosed for this hackathon build. See [SECURITY.md](SECURITY.md) for the privacy architecture and threat model.

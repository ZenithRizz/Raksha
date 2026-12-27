# Raksha

<div align="left">
  <img src="https://img.shields.io/badge/Framework-Next.js-000000?style=for-the-badge&logo=next.js" alt="Next.js" />
  <img src="https://img.shields.io/badge/Database-Supabase-3ECF8E?style=for-the-badge&logo=supabase" alt="Supabase" />
  <img src="https://img.shields.io/badge/AI-OpenRouter-FF6B6B?style=for-the-badge" alt="OpenRouter" />
  <img src="https://img.shields.io/badge/Auth-Google-4285F4?style=for-the-badge&logo=google" alt="Google" />
</div>

[![CI](https://github.com/ZenithRizz/Raksha/actions/workflows/ci.yml/badge.svg)](https://github.com/ZenithRizz/Raksha/actions/workflows/ci.yml)

# Raksha 
Raksha is a privacy-first AI safety companion that protects elderly users from phone- and message-based scams by instantly checking suspicious texts, calls, and messages without ever accessing personal data. It combines real-time scam detection, live-call guidance, and gamified training to help seniors and families recognise and avoid fraud before it happens.

## Live Demo

Explore the app here: [raksha-mu-five.vercel.app](https://raksha-mu-five.vercel.app)

## Overview

Raksha is a privacy-first product designed to help families respond confidently to scams without giving away device permissions or personal data. It blends a fast local rule engine with optional server-side AI escalation, a guided call coach, safety-circle invites, and recovery steps for urgent cases.

### What ships today

- **Check It:** a suspicion checker with a deterministic red-flag engine (scam patterns, look-alike brand domains, Hinglish phrases) and optional AI escalation. If the AI check is configured but fails, the result is marked incomplete instead of being shown as safe.
- **Check This Call:** one-question-at-a-time coaching with a high-risk hang-up path.
- **Scam Dojo:** practice drills on realistic phone screens: an Android-style SMS thread (unknown +91 numbers vs TRAI business headers ending in -S/-T) and a mail app where you can tap the sender to see the real address. After each answer the warning signs are highlighted on the screen. It also has a **Deepfake Lab** of seven real, documented cases: the Jordan Peele / Obama PSA, the Morgan Freeman and MIT Nixon deepfakes, the fake Sachin Tendulkar and Narayana Murthy ads, AI voice-clone calls, and the Arup video-call fraud. Each case has a question, a short lesson and a link to its source. Clips load from YouTube's privacy-enhanced domain only when the user taps play.
- **Golden Hour:** emergency recovery checklist for bank, 1930, and cybercrime reporting.
- **Family Circle:** private invite links, plus a "Tell my family" button that opens the phone's share sheet (or WhatsApp) with a short note the user sends themselves. The note never includes the suspicious message.
- **Accounts & profile:** Google sign-in with Supabase, profile setup, and usage metadata retention.

The app requests no device permissions. It never reads calls, contacts, messages, or the microphone.

## Detection quality

The rule engine is scored against a labeled set of Indian scam and genuine messages in [`eval/dataset.jsonl`](eval/dataset.jsonl) (English and Hinglish: bank KYC, parcels, digital arrest, electricity bills, jobs and tasks, family impostors, UPI, look-alike domains, and genuine OTP, bank, delivery and family messages). The set has two splits: **dev** is used while tuning rules, and **test** is held out and never tuned on.

A message counts as flagged when the verdict is amber or red.

| Rule engine | Split | Precision | Recall | False-alarm rate |
| --- | --- | --- | --- | --- |
| Before (v0.1) | test (46 msgs) | 77.8% | 31.8% | 8.3% |
| Current | test (46 msgs) | 100% | 95.5% | 0% |
| Before (v0.1) | dev (66 msgs) | 75.0% | 24.3% | 10.3% |
| Current | dev (66 msgs) | 100% | 100% | 0% |

These figures cover the rules alone, without the AI layer. The dataset is small and hand-written, so treat the numbers as a regression check rather than real-world accuracy. Adding real, anonymised scam reports is the most useful next step.

```bash
npm run eval                 # both splits
npm run eval -- --verbose    # per-category breakdown
```

CI fails if held-out precision or recall drops below 90%.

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

## Test

```bash
npm test       # unit tests
npm run eval   # detection quality on the labeled dataset
npm run lint
```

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

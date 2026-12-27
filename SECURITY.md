# Raksha security and privacy

Raksha is designed as a zero-permission scam coach. The current demo is client-first and uses seeded flows so it never needs access to calls, contacts, messages, SMS, notifications, a microphone, or background activity.

## Data principles

- Analysis happens only after an explicit user action.
- The suspicious content a user submits is never stored. Only outcome metadata (event type, input type, severity, score) is written, and only with the user's opt-in consent.
- Stored usage metadata is deleted automatically after 24 hours by a scheduled database job (`pg_cron`), and users can delete it immediately from their profile.
- "Tell my family" opens the device share sheet (or WhatsApp) with a short, fixed note that the user sends themselves. Raksha does not send alerts on the user's behalf, and the note never contains raw messages, links, screenshots, or recordings.
- A family invite stores only the contact the user typed (email or phone), an optional relationship label, and a random token, all under row-level security scoped to the inviting user.
- The invite link is created and delivered by the server-side `/api/invite` route (signed-in users only, rate-limited). When email/SMS delivery is configured, the recipient's contact and the one-time link are shared with the delivery channel (Brevo for email; a self-hosted or hosted open-source Android SMS gateway for SMS) solely to deliver the invite; if nothing is configured, no message is sent and the user copies the link manually.
- No advertising SDKs or third-party analytics are included.
- The product is advisory. A green result is never a guarantee of safety.

## Application security controls

- `/api/analyze` runs server-side only; the OpenRouter key is never exposed to the browser.
- When Supabase is configured, `/api/analyze` requires a valid Supabase access token.
- `/api/analyze` is rate-limited per IP (best-effort, per instance).
- Deepfake Lab videos are not loaded until the user taps play. They come from `youtube-nocookie.com`, the only third-party frame the CSP allows (`frame-src`). That one iframe sends a referrer, because YouTube embeds refuse to play without one; the rest of the app keeps `Referrer-Policy: no-referrer`.
- The LLM layer can only raise the severity produced by the deterministic rule engine; it can never lower it. Submitted content is passed to the model strictly as data to classify.
- If the LLM layer is configured but fails (timeout, error, or unparseable output), a rules-only "green" result is downgraded to amber and marked incomplete, so an outage can never make a message look safe. Only the failure reason is logged, never the submitted content.
- Response headers set a strict Content-Security-Policy, `X-Frame-Options: DENY`, `Referrer-Policy: no-referrer`, and a `Permissions-Policy` that denies camera, microphone, and geolocation.
- Row-level security restricts every `profiles` and `usage_events` row to its owner.

## Threat model

| Asset | Threat | Mitigation |
| --- | --- | --- |
| Suspicious message or screenshot | Accidental exposure to a family member or vendor | Data minimization, explicit submission, 24-hour retention target |
| Verdict integrity | Prompt injection in submitted scam text | Treat submitted content as data; deterministic red-flag floor and structured output |
| Guardian privacy | Guardian gaining message visibility | Share event metadata only; transparency screen and unlink control |
| Recovery details | Sensitive incident data retained too long | Draft-only retention while checklist is active; explicit keep action for summaries |
| API credentials | Client-side key leakage | LLM calls run only in the server-side Next.js route handler; the key is never sent to the browser |
| Analyze endpoint abuse | Anonymous quota drain / spam | Supabase session required, per-IP rate limiting |

## Scope boundary

The hackathon build intentionally does not integrate with OS telephony, SMS, call logs, notifications, contacts, or background microphone services. Recovery phone links are user-initiated standard `tel:` links. This is a design-intent statement aligned with DPDP Act 2023 principles, not legal advice or a completed compliance program.

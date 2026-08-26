# Raksha security and privacy

Raksha is designed as a zero-permission scam coach. The current demo is client-first and uses seeded flows so it never needs access to calls, contacts, messages, SMS, notifications, a microphone, or background activity.

## Data principles

- Analysis happens only after an explicit user action.
- Family alerts contain event type, timestamp, and a short verdict summary. They never contain raw messages, screenshots, or recordings.
- Production submissions are intended to be deleted within 24 hours by default; the demo does not persist user submissions.
- No advertising SDKs or third-party analytics are included.
- The product is advisory. A green result is never a guarantee of safety.

## Threat model

| Asset | Threat | Mitigation |
| --- | --- | --- |
| Suspicious message or screenshot | Accidental exposure to a family member or vendor | Data minimization, explicit submission, 24-hour retention target |
| Verdict integrity | Prompt injection in submitted scam text | Treat submitted content as data; deterministic red-flag floor and structured output |
| Guardian privacy | Guardian gaining message visibility | Share event metadata only; transparency screen and unlink control |
| Recovery details | Sensitive incident data retained too long | Draft-only retention while checklist is active; explicit keep action for summaries |
| API credentials | Client-side key leakage | LLM calls must remain server-side in the production FastAPI integration |

## Scope boundary

The hackathon build intentionally does not integrate with OS telephony, SMS, call logs, notifications, contacts, or background microphone services. Recovery phone links are user-initiated standard `tel:` links. This is a design-intent statement aligned with DPDP Act 2023 principles, not legal advice or a completed compliance program.

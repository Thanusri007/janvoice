# Voice First Civic Complaint Flow — Implementation Plan

## Goal

A citizen signs in once, chooses one of the eight supported languages, describes a civic issue, and stays in JanVoice while the app prepares a report and routes it to the correct local channel. GPS is requested only when the citizen starts this feature. A language based state is a fallback only when location cannot provide a state; GPS jurisdiction always takes precedence. The user can review the interpreted complaint, location, recipient, and message before anything is sent.

## User journey

1. Sign in with Google/Firebase. Use the verified account email as the citizen's receipt address; never use it as SMTP credentials or forge it as the sender.
2. Choose **Civic complaint** or another existing government service. Show example categories: streetlights, roads, flooding/drainage, electricity, sanitation, water, and other civic issues.
3. Ask for location permission once at feature entry. If allowed, reverse geocode coordinates to state, district, municipality and address. If denied/unavailable, use the selected-language default as a suggestion and ask the user only when the jurisdiction remains ambiguous.
4. Capture speech in the selected language. Run language locked transcription; classify the issue and flag urgent life safety terms. Preserve the original transcript and show a translated/formalized draft for correction.
5. Ask only for missing details, one at a time: exact locality/landmark, name and reachable phone if required by the authority, and optional photo. Read the completed report back in the chosen language.
6. Resolve the official channel from a maintained, source linked directory. Display whether that channel supports a documented API, portal, phone or public email. Do not infer that a general department mailbox accepts complaints.
7. On confirmation, create a JanVoice tracking record. If a channel explicitly accepts email, send from a configured service mailbox, set Reply-To and CC to the verified signed-in user email, and record SMTP acceptance as email delivery only. Do not call it an official filing or invent a municipal reference number.
8. Open the relevant official site in the in-app 16:9 panel as an optional guided continuation. A Playwright worker may load/read supported public pages in headless mode, but must not evade login, CAPTCHA, OTP, payment, consent or final submit. The citizen handles those steps.
9. Track JanVoice intake status separately from official status. An official reference/status is stored only after the citizen provides it or an authorized integration returns it.

## Components

- Android: complaint category entry, selected language, permission-on-demand GPS, native 16:9 portal panel, spoken confirmation and review.
- API: authenticated `POST /api/v1/file-complaint`, strict schemas, idempotency key, rate limits, audit events, ownership checks, and user scoped retrieval/deletion.
- Triage: deterministic safety keyword prechecks plus optional strict-schema LLM classification/formalization. LLM output is a suggestion and cannot dispatch without citizen review.
- Geocoding/routing: cached, rate limited Nominatim requests with a truthful User-Agent; state/district/ULB directory carries source URL, verified date, supported channels and confidence. Language-state is fallback only.
- Storage: encrypted or access controlled persistent database with retention/deletion policy; do not store phone/email unless necessary and consented. Keep transcripts separate from analytics.
- Mail: SMTP TLS from app-owned credentials; recipient allow list from source checked configuration. User identity is Reply-To/CC only. No automatic send to CPGRAMS because its official guidance says email complaints are not entertained.
- Portal worker: bounded headless Playwright page inspection, domain allow-list, no credential storage, no CAPTCHA/OTP solving, no submit/payment action. Return a suggested handoff to the app.
- Operations: health checks, structured redacted logs, retry queue/dead-letter handling, abuse throttling, monitoring and auditable delivery/official status.

## Official channel research (checked 13 Dec 2026)

| Area | Publicly documented route | What JanVoice can claim |
| :--- | :--- | :--- |
| Haryana ULB | [e-Samadhan](https://grs.ulbharyana.gov.in/); department lists IT grievance helpline 1800-8900-929 | Portal handoff is documented. No public citizen-submission REST API or blanket complaint-email acceptance was located. |
| Telangana | [Prajavani](https://prajavani.cgg.gov.in/); local civic pages link citizens to Prajavani | Portal handoff is documented. Municipality pages may list email contacts, but a public complaint API or universal permission to file by email was not found. |
| GHMC | Official Citizen Charter documents website/call-centre complaint registration and SMS reference after registration | A reference is issued by GHMC after registration; JanVoice email or local ticket cannot claim that reference. |
| Central CPGRAMS | [pgportal.gov.in](https://pgportal.gov.in/); public guidance explicitly says grievances sent by email will not be entertained | Use portal handoff. Do not email complaint payload to CPGRAMS or label a mail as filed. |

No public open REST endpoint was found for direct civic complaint registration in the researched channels. Establishing API access would require a signed integration agreement and API documentation from each authority.

## Rollout gates

1. Implement safe intake, identity, consent, location, category, review and JanVoice receipt.
2. Add verified source-backed jurisdiction records; do not enable arbitrary email destinations.
3. Integrate mail only for authorities whose official instructions explicitly accept complaints by email.
4. Add headless read-only portal assistance and in-app panel; manual security and legally binding steps remain user controlled.
5. Test each language using real recordings from multiple speakers and phones, not typed transcript fixtures alone. Track transcription quality, intent routing, jurisdiction, TTS availability and recoveries separately per language.
6. Pilot with the target authority and obtain written API/automation permission before claiming official automated filing.

## Acceptance criteria

- The app requests GPS once at complaint-flow entry and can recover if permission is denied.
- GPS state takes precedence over language defaults; uncertain locality asks one concise clarification.
- All eight languages get equivalent prompts, recognition routing, confirmation, and correction controls; unsupported device TTS is reported clearly.
- Classification never silently submits a complaint; citizen reviews exact content and destination first.
- JanVoice receipt, SMTP delivery, portal handoff, and official registration are four distinct states.
- No OTP, CAPTCHA, government password, or final authorization is captured or automated.
- API tests cover validation, auth, category and urgency, jurisdiction fallback, email allow-list, retries, and privacy deletion.
- Device tests cover each language end to end with actual microphone audio and a human reviewer.

# JanVoice Firebase deployment status

Updated: 2026-12-12

## User-selected deployment

- Strict zero spend: static Firebase Hosting only.
- Target URL: `https://janvoice.web.app` (Hosting site ID `janvoice`).
- The voice, grievance save, portal handoff, and tracking API are disabled in this build. The flow page explains that it collects no audio or grievance details.
- No billing account or paid cloud service has been enabled.

## Prepared locally

- `frontend/scripts/build-firebase.mjs` builds a static Next.js export into `frontend/.next-firebase` and sets `NEXT_PUBLIC_VOICE_API_ENABLED=false`.
- The website and flow page now include a top-right Google profile button. It supports Firebase Google sign-in, account display, and sign-out when Firebase Auth is configured.
- Firebase web app config is stored locally in ignored `frontend/.env.local`; the static build preserves it. `NEXT_PUBLIC_GOOGLE_AUTH_ENABLED` remains `false` until the Google provider is configured.
- `firebase.json` deploys static files only, with CDN-friendly immutable caching for hashed assets.
- `frontend/app/flow/page.tsx` disables API actions and states that no audio or grievance details will be collected in static-only mode.
- The regular local app still uses the FastAPI service. The local production build passed, the frontend suite passed, and the backend suite passed (25 tests).

## Firebase access and site status

- Firebase CLI account: `akshith.jakkaraju.10@gmail.com`.
- Google Cloud project `janvoice-civic-2026` is active and Firebase is attached. Hosting site ID `janvoice` and Firebase Web App `JanVoice Web` are created.
- Static hosting deployed successfully to `https://janvoice.web.app`; both `/` and `/flow` return HTTP 200.
- Firebase Authentication Google provider is not enabled yet. The profile panel clearly reports that sign-in is pending.

## Next actions

1. Choose a real support email for the Google OAuth consent brand. Firebase's CLI provider config requires a support contact; the account email should only be used if its owner approves showing it to sign-in users.
2. Enable Google Sign-In with `firebase init auth` (or the Firebase Auth provider configuration) and deploy the Auth config. Confirm `janvoice.web.app` as an authorized domain.
3. Set `NEXT_PUBLIC_GOOGLE_AUTH_ENABLED=true` in `frontend/.env.local`, then run `firebase deploy --only hosting` again.

## Zero-cost limits

- Firebase Hosting includes no-cost static storage and CDN transfer quotas. Exceeding Spark-plan quotas disables service until the next period or an upgrade.
- The JanVoice voice service cannot run in this static-only deployment. It needs an online backend; Cloud Run requires a billing-enabled project and is outside the zero-spend choice.
- Google profile sign-in will not add grievance storage or voice processing to this static deployment.

## References

- [Firebase Hosting usage quotas and pricing](https://firebase.google.com/docs/hosting/usage-quotas-pricing)
- [Firebase pricing plans](https://firebase.google.com/docs/projects/billing/firebase-pricing-plans)
- [Firebase Hosting multisites and site IDs](https://firebase.google.com/docs/hosting/multisites)

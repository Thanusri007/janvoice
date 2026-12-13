# JanVoice government service assistant

## Implementation plan

1. Keep the existing language cards, typography, dark workspace and eight speech choices. Selecting a language leads straight to a spoken question about the person's need. Keep saved grievance tools on a separate route. The service assistant should never create a grievance to open a portal.
2. Resolve requests against a directory of official services. Distinguish first issue, reprint, download, correction and appointment where appropriate. Ask a short follow-up when a task or state is unclear. Offer a searchable directory and the National Portal of India for unsupported services. Show the provider and destination before opening.
3. Start a local, isolated browser for the chosen service. Keep the official site in its own browser context and display a masked interactive view inside JanVoice. Use a fixed list of service IDs, origins, navigation choices and form fields. No arbitrary URL, JavaScript, keyboard or coordinate command should be accepted from speech or the client.
4. Read the visible controls on each supported page. Describe the current field in the selected language. Convert spoken names to an editable English spelling, parse numbers and dates, and ask the person to check before filling. Verify the field after entry. Pause if the origin, form or focused control changes unexpectedly.
5. Keep verification, passwords, consent, document uploads, payments and submission on the official site. Tell the person when the site needs them. Offer refresh, correction, manual takeover and a direct link on failure. Only the portal can issue a receipt.
6. Check representative local browser paths for PAN, Aadhaar and other services, speech and mobile layout. Document exactly which pages were accessible and which require manual work. Never use real identification numbers for development checks.

## Portal research

Start from [India.gov.in](https://www.india.gov.in/services), [UIDAI](https://www.uidai.gov.in/en/aadhaar-online-services), the [Income Tax Department](https://www.incometaxindia.gov.in/en/pan), [Passport Seva](https://www.passportindia.gov.in/psp/Apply), [Election Commission](https://voters.eci.gov.in/), [NFSA](https://nfsa.gov.in/portal/appl/), [Telangana MeeSeva](https://ts.meeseva.telangana.gov.in/) and the official service providers in the directory. A listed site may require sign-in or a visit to a service centre. Availability and the controls on each page can change.

## Local implementation and checks

Open [the language picker](http://127.0.0.1:3000/flow) with the local API running on port 8000. The eight language cards start a spoken request. Telugu has the most complete prompts and digit parsing. Some provider descriptions and navigation cues are in English for the other languages. [Saved grievances](http://127.0.0.1:3000/flow/records) stay separate. Firebase Hosting has no browser worker or speech API.

| Service | What JanVoice demonstrated | What the citizen still does |
| --- | --- | --- |
| [New PAN](https://onlineservices.proteantech.in/paam/endUserRegisterContact.html) and [reprint](https://onlineservices.proteantech.in/paam/ReprintEPan.html) | Selected Form 93, highlighted six fields and switched to surname in the preview. Synthetic Telugu speech produced an editable English spelling. | Check all text. Handle verification and finish on Protean. Reprint IDs require a separate review. |
| [Aadhaar centre finder](https://bhuvan.nrsc.gov.in/aadhaar/) | Selected PIN search, entered 500001 and retrieved eight distinct address rows during the check. | Confirm availability and visit the centre if needed. This search does not enrol anyone. |
| [DigiLocker](https://accounts.digilocker.gov.in/v3/signup_request), [Passport Seva](https://www.passportindia.gov.in/forms/registration), [CPGRAMS](https://pgportal.gov.in/Registration) | Loaded the registration pages, then disconnected their network and exercised sample name, date, address or email controls as applicable. | Complete remaining choices and registration. Signing up does not complete an application. |
| myAadhaar download, PVC, updates and appointment | The current connection returned a block page. The guide showed a direct link and an alternative centre search. | Use the official service when accessible. Field support on blocked pages is unverified. |
| Other directory entries | Guided page opening, scrolling and manual continuation where reachable. VAHAN and the two state status lookups have additional mappings that still need validation. | Check the authority, select any unsupported controls and finish there. |

The catalogue contains 30 routes including multiple tasks on the same site. The browser checks an allowlist and live form controls. It refreshes masked screenshots on action or request. Name conversion is a spelling suggestion. It cannot verify identity, interpret every page, or infer successful submission. No real personal details, payment or completed application were used. Keep JanVoice open. The isolated browser closes on disconnect or after 30 minutes without a request.

## Maintenance

Service IDs and destinations live in `backend/app/agent/portals.py`. Review the precise origin, redirects, control type, label and identifiers before adding mappings to `service_browser.py`. Add phrase variants in `frontend/app/flow/services.ts`, localized questions in `guideCopy.ts` and conversions in `panSpeech.ts`. The local API exposes `GET /api/portals` and a session-bound WebSocket at `/api/portal`. The client sends a service ID and a limited action. It cannot provide arbitrary URLs, selectors or code.

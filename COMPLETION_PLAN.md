# JanVoice completion plan

Updated: 2026-12-12

## Product boundary

JanVoice prepares and explains a citizen-controlled filing. It must not claim an official grievance was filed, invent a portal field mapping, bypass OTP/CAPTCHA, or claim an official status/processing time without an authorised integration and a portal-issued receipt. Government portals remain responsible for accepting, validating, and tracking submissions.

## Work list

- [x] Confirm local speech, review, correction, and local reference lookup are real model/API flows; record the Telugu transcription limitation from the end-to-end synthetic-audio run.
- [x] Collect the applicant name and optionally collect a pension/member ID for pension complaints. Explain that the optional ID stays in this local database and include it in local-session deletion.
- [x] Generate a structured application handoff packet from saved fields and source-backed service routes. Identify the field values as reference material because official portal field mappings are not verified.
- [x] Add a citizen-controlled portal handoff: open the source-backed official service, present copyable/exportable details, and leave login, OTP, CAPTCHA, final review, and submission to the citizen.
- [x] Let the citizen record a portal-issued reference and observed status after filing. Mark it citizen-reported, keep JanVoice status local, and never present the JanVoice ID as an official ID.
- [x] Add migration-safe persistence, session ownership checks, request validation, and delete-with-session behavior for the new data.
- [x] Verify targeted backend/API tests, the full backend test folder, frontend tests/build, and a live API run. Document the remaining government-integration boundary below.
- [ ] Add a real government submission/status integration only after the relevant department publishes an authorised API or approves a specific automation integration and its security/data terms are implemented.

## Current integration facts

### Local Telugu PAN guide

- Open [PAN assistance](http://127.0.0.1:3000/flow?lang=te&service=pan) on the computer running both local services. Install the backend requirements and frontend dependencies, keep Chrome or Edge installed, and use the existing Telugu speech models. This feature is disabled on Firebase Hosting.
- Ask “నాకు కొత్త పాన్ కార్డు కావాలి” or “నా పాన్ కార్డు పోయింది”. Confirm the service first. For an Indian individual without a PAN, the guide selects Form 93 by label. For a replacement, check the eligibility notice on Protean. A bank card request requires the issuing bank.
- The assistant opens an isolated browser. It sends a masked snapshot of the supported form area to the local page after a read or write. The snapshot is not an interactive iframe. Keep JanVoice open. Disconnecting or leaving the local session idle for 30 minutes closes its browser.
- The guide uses Telugu IndicConformer dictation, Piper prompts and editable Sanscript spelling suggestions. Check the result against your documents. Speak “నింపండి” to apply an ordinary answer or use the button. PAN and Aadhaar require an explicit on-screen check and click. These are format checks only. You can enter values directly on Protean and refresh the field list in JanVoice.
- Within the PAN guide, the loopback WebSocket handles short recordings in memory. The grievance database is not used for PAN details. Confirmed values go into the real provider page. The original grievance microphone still uses its temporary file transcription endpoint.
- Choose “నేనే కొనసాగిస్తాను” for manual control. This ends assisted writes for the current session. Use “పేజీ మళ్లీ చదవండి” to check for recognized steps. Consent, CAPTCHA, OTP, supporting documents, payments and submission are handled by the applicant. Only the provider can confirm acceptance or provide a receipt. Later authenticated pages have not been validated.
- References include the [Income Tax Department PAN guide](https://www.incometaxindia.gov.in/en/pan), [Protean registration](https://onlineservices.proteantech.in/paam/endUserRegisterContact.html) and [Protean reprint](https://onlineservices.proteantech.in/paam/ReprintEPan.html). The adapter is limited to those first forms and does not solve challenges or submit requests.

### Grievances

- Telangana Prajavani is linked by Telangana district government guidance for public grievances.
- Telangana MeeSeva's official FAQ says Aasara pension applications are available through MeeSeva and lists application details. This does not establish that MeeSeva is the correct route for a missed-payment grievance.
- CPENGRAMS is a Government of India pension grievance service; use it only when the citizen confirms their pension is in scope.
- Source pages checked: [Medak district Prajavani instructions](https://medak.telangana.gov.in/service/how-to-lodge-a-grievance/), [Telangana MeeSeva FAQ](https://www.mgov.telangana.gov.in/faqnew.html), [CPENGRAMS](https://www.pgportal.gov.in/pension/).
- No authorised JanVoice government submission or status API credentials/integration are configured. Do not automate or simulate final submission.
- Official portal field layouts and field mappings were not represented as known facts. The handoff packet lets the citizen transfer and check the values on the real form.
- The local SQLite database is not encrypted at the application layer. The optional pension/member ID is disclosed as sensitive and can be skipped; session deletion removes it. Add platform-appropriate encryption/key management before distributing JanVoice beyond a trusted local installation.

## Verification log

- 2026-12-12: Local browser journey exercised with Piper-generated Telugu audio fed through Chromium's simulated microphone. Browser recorder → local Indic speech recognition → agent questions → editable review → Telugu WAV generation → local save → lookup all responded. The transcript dropped the complaint's negation, so transcript review is mandatory. Test data was deleted.
- 2026-12-12: Official-source route research recorded above. Portal submission and official tracking remain unsupported until a real authorised integration exists.
- 2026-12-12: Added required applicant name, optional pension/member ID prompt for pension complaints, an exportable handoff packet, official service selection, citizen-reported portal receipt/status storage, and delete-with-session cleanup. Existing SQLite databases receive additive columns at startup.
- 2026-12-12: Backend `pytest -q`: 25 passed. Frontend Vitest: 1 passed. Next.js production build completed. Live API journey created a local draft, prepared a packet, stored a test citizen-reported portal receipt, and verified cleanup by confirming the record then returned 404. The live app servers were restarted on ports 8000 and 3000 to load the changes.
- 2026-12-12: A previous full `pytest -q` collection exposed `backend/test_piper_direct.py` performing audio work on import and creating a malformed WAV. It is now a standalone diagnostic with a guarded entry point and configured WAV headers.
- 2026-12-12: After the backend restart, a local Telugu WAV sent to the running transcription endpoint returned HTTP 200 and Telugu-script text. The model retained “రావడం లేదు” in this run, but dropped “గత” and rendered “పెన్షన్” as “పెన్షం”; the classifier now recognizes that ASR spelling variant. Voice review remains a required citizen checkpoint.

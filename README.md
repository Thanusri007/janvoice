<p align="center"><img src="docs/assets/janvoice-banner.svg" alt="JanVoice — Government services, in your own words" width="100%"></p>

<p align="center"><a href="https://janvoice.web.app"><strong>Website</strong></a> · <a href="https://github.com/Thanusri007/janvoice/releases/latest/download/JanVoice.apk"><strong>Download APK</strong></a> · <a href="#service-directory">Services</a> · <a href="#getting-started">Developer setup</a></p>

<p align="center">
<img alt="Android" src="https://img.shields.io/badge/Android-10%2B-3DDC84?logo=android&amp;logoColor=white">
<img alt="Whisper" src="https://img.shields.io/badge/Speech-Whisper.cpp-071C48">
<img alt="Next.js" src="https://img.shields.io/badge/Web-Next.js-111111?logo=nextdotjs">
<img alt="FastAPI" src="https://img.shields.io/badge/Local_API-FastAPI-009688?logo=fastapi&amp;logoColor=white">
<img alt="Firebase" src="https://img.shields.io/badge/Hosting-Firebase-004CEF?logo=firebase&amp;logoColor=white">
</p>

# JanVoice

**Speak in your language. Understand the next step. Stay in control of your application.**

JanVoice helps people navigate government services through voice, with particular attention to older adults and people who are uncomfortable with English forms. Select a language, describe the help you need, and open the relevant service inside the Android app. JanVoice reads supported instructions aloud and helps enter confirmed details into recognized form fields.

This repository contains the native Android application, a responsive download website, and an optional local Python backend for desktop voice and assisted-browser workflows. The public website distributes the APK; it does not host the local speech backend.

> **Current scope:** voice guidance and assisted entry on supported portal pages. OTPs, CAPTCHA, login, payments, and final legally significant confirmations stay with the person using the app. A listed website does not mean every page or application on that website is automated or verified.

## What you can do

| Capability | How it helps |
| :--- | :--- |
| Speak a request | Routes supported requests such as first PAN application, PAN download, Aadhaar download, and other listed services. |
| Choose a familiar language | Eight language editions, localized prompts, and spoken responses where a device voice is available. |
| See the actual portal | A separate Android WebView displays the website in a desktop-style, 16:9 viewing area. |
| Fill supported fields by voice | Recognized field adapters connect spoken answers to the current field, with review and correction. |
| Use native Android permissions | Complaints route directly to Bengaluru. Microphone permission is requested on the first mic tap. Android controls the permission choices. |
| File a Bengaluru civic complaint | Confirm the spoken complaint and optional photos, then send it from the signed-in Google account to the BBMP Commissioner's published address. The app saves a JanVoice reference and the real Gmail send result. |
| Review a complaint later | My complaints shows the transcript, place, BBMP destination, timestamp, JanVoice reference, and whether Gmail accepted the message. An official BBMP acknowledgment remains pending until BBMP responds. |
| Reuse a phone number | A system picker can offer a SIM-associated number for a phone field. Choosing it fills the field directly; the user can check it on the portal before continuing. |
| Speak numbers and dates | Supports incremental entry, correction, and date validation; spoken-number coverage varies by language. |
| Skip an optional middle name | Understands supported phrases meaning no middle name, without skipping required fields. |
| Confirm names and places | Review spelling and the intended state before continuing. |
| Get accessible guidance | Large-text and slower-speech options, repeat/read-back help, recording feedback, and family-helper guidance. |
| Save useful information | Recent service history, optional Google sign-in, encrypted local profile/receipt metadata, and document selection. |
| Read document text | On-device Latin-script OCR extracts printed text for review. |
| Return to a service | Reopen recent services and retain reference information; this does not restore authenticated portal sessions. |
| Understand manual steps | Guidance for authentication, CAPTCHA, payment, and final confirmations. |

## The user journey

Choose any supported language and describe the service you need—for example, applying for a new PAN card. The selected language should guide recognition and spoken instructions throughout the journey. State selection is requested for services that need it. Location permission is only requested for civic complaints.

```mermaid
flowchart TD
    A[Choose a language] --> B[Tap the mic and describe the need]
    B --> C[Confirm service and required location]
    C --> D[Open the official portal]
    D --> E[Hear the supported field prompt]
    E --> F[Speak, review and confirm]
    F --> G[Fill the recognized field]
    G --> H{Next step}
    H -->|Another field| E
    H -->|Manual verification| I[User completes OTP, CAPTCHA or confirmation]
    I --> H
    H -->|Portal result| J[Review and retain the real reference]
```

The app uses bounded routing and portal-specific rules, not a general-purpose AI agent capable of reliably operating every website. Unsupported pages require manual interaction. A service-page reference must come from its government portal. Complaint emails use the separate flow described below, where a JanVoice reference and a Gmail send result do not confirm government registration.

## How the pieces connect

```mermaid
flowchart LR
    SITE[Next.js website] --> HOST[Firebase Hosting]
    HOST --> APK[GitHub APK release]
    APK --> A[Android app]
    A --> V[Local speech recognition]
    V --> J[Journey and field rules]
    J --> P[Official portal WebView]
    J --> T[Android text-to-speech]
    A --> S[Encrypted local profile and receipts]
    A --> G[Firebase Google sign-in]
    G --> C[Review complaint and optional photos]
    C --> WORKER[Cloudflare Worker on free plan]
    WORKER --> DB[Firestore in Mumbai]
    WORKER --> MAIL[User-authorized Gmail API]
    MAIL --> BBMP[BBMP Commissioner's published email]
    DB --> HISTORY[My complaints and send status]
    MAIL --> HISTORY
```

The optional desktop stack is a separate path:

```mermaid
flowchart LR
    U[Local web client] --> F[FastAPI]
    F --> S[Whisper or IndicConformer STT]
    F --> T[Piper speech output]
    F --> B[Playwright assisted browser]
    F --> D[SQLite or configured Firestore]
```

No paid generative AI API is required by the current Android voice path. Government websites require internet. Firebase quotas, optional cloud deployments, and government fees are separate from local speech processing.

## Technology stack

| Layer | Technology | Use in JanVoice |
| :--- | :--- | :--- |
| Native application | Java, Android SDK | Activity, microphone, WebViews, lifecycle, and device integration. |
| App interface | TypeScript, HTML, CSS | Language selection, microphone, prompts, accessibility, history, and journey UI. |
| App bundling | esbuild | Bundles the Android interface scripts. |
| Native speech bridge | C++, JNI | Connects Android audio to whisper.cpp. |
| Offline speech recognition | whisper.cpp, GGML base q5_1 | Quantized multilingual model bundled in the APK. |
| App speech output | Android TextToSpeech | Reads prompts using available device voices. |
| Document reading | Google ML Kit Latin OCR | Recognizes printed Latin-script text for review. |
| Authentication | Firebase Auth, Google Identity, Credential Manager | Optional Google sign-in, separate from government portal login. |
| App storage | AndroidKeyStore, AES-GCM, SharedPreferences | Encrypted profile and receipt metadata scoped to an account or guest. |
| Portal assistance | Android WebView, JavaScript DOM adapters | Reads recognized controls and fills supported fields. |
| Web frontend | Next.js 15, React 19, TypeScript | Responsive website and desktop workflow components. |
| Motion | GSAP, CSS, canvas | Scroll effects, waveform visuals, and animations. |
| Transliteration | Sanscript | Indic-script helpers in web code. |
| Website hosting | Firebase Hosting | Static download website. |
| Complaint API | Cloudflare Workers Free, JavaScript, jose | Verifies Firebase identity, records each ticket, checks the Gmail sending account, and returns the send result. |
| Complaint database | Cloud Firestore Native, `asia-south1` | Stores each signed-in citizen's complaint history. Direct client reads and writes are denied by Firestore rules. |
| Complaint email | Gmail API, user-granted `gmail.send` | Sends the citizen-confirmed complaint from their Google account to BBMP's published Commissioner contact. |
| Desktop API | Python, FastAPI, Uvicorn, Pydantic | Optional local API, validation, speech, and workflow endpoints. |
| Desktop recognition | faster-whisper, sherpa-onnx | Whisper and regional IndicConformer transcription. |
| Desktop speech output | Piper | Local backend speech synthesis; not the Android TTS engine. |
| Audio decoding | PyAV | Backend audio decoding. |
| Desktop browser | Playwright | Assisted portal navigation and supported form handling. |
| Local database | SQLite | Default local backend persistence. |
| Optional cloud database | Firestore, Firebase Admin | Configurable storage and authentication integration. |
| Native build | Gradle, CMake, Ninja, Android NDK | Java/native compilation, packaging, and signing. |
| Dependency management | npm, pip, Docker | Packages and optional container configuration. |
| Checks | Vitest, Testing Library, pytest, Node | Web, backend, journey-rule, and portal-fixture checks. |

Exact versions are recorded in [package-lock.json](frontend/package-lock.json), [requirements.txt](backend/requirements.txt), and [build.gradle](android/build.gradle).

## Speech models

| Runtime | Model or engine | Deployment |
| :--- | :--- | :--- |
| Android offline STT | Whisper **base q5_1** through whisper.cpp | Runs on the phone; bundled model. |
| Desktop general STT | `Systran/faster-whisper-small`, CPU/int8 configuration | Local Python backend; separate download. |
| Desktop regional STT | sherpa-onnx IndicConformer regional models | Local backend; separate model downloads. |
| Android TTS | Installed Android speech voices | Availability depends on the device. |
| Desktop TTS | Piper language voices | Local backend; separate downloads. |

## Languages

| Language | Native name | Code | Greeting |
| :--- | :--- | :---: | :--- |
| Telugu | తెలుగు | `te` | నమస్కారం |
| English | English | `en` | Hello |
| Hindi | हिन्दी | `hi` | नमस्ते |
| Tamil | தமிழ் | `ta` | வணக்கம் |
| Malayalam | മലയാളം | `ml` | നമസ്കാരം |
| Gujarati | ગુજરાતી | `gu` | નમસ્તે |
| Kannada | ಕನ್ನಡ | `kn` | ನಮಸ್ಕಾರ |
| Marathi | मराठी | `mr` | नमस्कार |

All eight languages are part of the product scope. Every language needs the same complete journey: recognizing the request, understanding the intended service, reading instructions aloud, entering details, correcting mistakes, and handling manual verification. Current coverage and validation are uneven; the existing tests do not establish complete support in every language. Names, accents, noise, installed voices, and device performance affect results.

## Civic complaints

Choose **File a civic complaint**, add any photos, then tap the mic and describe the issue and its street or landmark. The app shows the Bengaluru recipient before recording and sends when the transcript is ready. Google may ask you to authorize Gmail. You can replay or share the resulting ticket from My complaints. Filing works from anywhere without a location permission prompt.

After Google sign-in, the citizen grants Gmail send permission. JanVoice verifies that the Gmail account matches the signed-in account, stores the complaint under that citizen's Firestore history, and emails it to the BBMP Commissioner's published address, `comm@bbmp.gov.in`. My complaints displays the original transcript, place, recipient, timestamp, JanVoice reference, and the result returned by Gmail. A JanVoice reference is not an official BBMP case number. A Gmail success means Google accepted the outgoing email; it does not confirm BBMP receipt, registration, or resolution. The app reports those as pending until BBMP responds.

The other jurisdiction links below are a service directory and research references. They are not used by this Bengaluru direct-email flow.

The email destination is BBMP's public Commissioner contact listed on the [BBMP contact page](https://site.bbmp.gov.in/contact.html). JanVoice sends a citizen-approved report there; the email itself does not establish that BBMP registered or acted on it.

### Issue categories

| Category | Examples |
| :--- | :--- |
| Streetlights | Broken lights or fallen poles |
| Roads | Potholes, damaged roads, or footpaths |
| Flooding / drainage | Waterlogging, blocked drains, open manholes |
| Electricity | Outages, damaged wires, or transformers |
| Sanitation | Garbage collection, waste, or street cleaning |
| Water supply | No drinking water or broken supply lines |
| General civic | Other local public-service issues |

### Complaint channels

| Jurisdiction | Entry point | Verified behavior / caveat |
| :--- | :--- | :--- |
| Andhra Pradesh | [PGRS](https://pgrs.ap.gov.in/) · [Government citizen manual](https://cdma.ap.gov.in/sites/default/files/pgrs.pdf) | Manual documents grievance filing without an account; CAPTCHA and citizen confirmation may still be needed. |
| Odisha urban bodies | [Sahar Sathi](https://saharsathi.odisha.gov.in/) | Government support centre says it can register a complaint by phone at 1929. JanVoice opens the phone dialer; the citizen chooses whether to call. |
| Dhanbad | [Dhanbad Municipal Corporation-branded form](https://dmcdhanbad.com/online-complaint-eng) | The inspected form showed no account or OTP prompt. It uses a `.com` host, not a government domain; verify the authority before sharing personal details. |
| Hyderabad / GHMC | [GHMC grievance intake](https://igs.ghmc.gov.in/operator/send_otp_mobile) | Official intake begins with phone verification. |
| Warangal / GWMC | [GWMC registration](https://gwmc.gov.in/grievance_registration.aspx) | Municipal grievance form; complete any verification the portal requests. |
| Other Telangana locations | [Prajavani](https://prajavani.cgg.gov.in/) | State grievance portal; check that the relevant department accepts the issue. |
| Haryana urban bodies | [e-Samadhan](https://grs.ulbharyana.gov.in/) | State ULB grievance portal; sign-in or phone verification may be required. |
| Chennai / GCC | [Greater Chennai Corporation](https://erp.chennaicorporation.gov.in/pgr/citizen/BeforeReg.do) | Complaint registration begins with mobile OTP verification. |
| Chhattisgarh urban bodies | [NIDAAN 1100](https://nidaan.cg.gov.in/website/) · [citizen manual](https://nidaan.cg.gov.in/website/assets/documents/NIDAAN-1100-CITIZEN-USER-MANUAL-EN.pdf) | Manual documents a Guest User route without account creation. It does not guarantee later steps are OTP-free. |
| Telangana electricity | [TGSPDCL](https://tgspdclwebportal.tgsouthernpower.org/) / [TGNPDCL](https://tgnpdcl.com/) | Route depends on the distribution district; verify the utility jurisdiction on the portal. |
| Other locations | No local channel confirmed in JanVoice's current routing set | CPGRAMS is a central-government channel, not a confirmed municipal filing route. Do not treat a fallback portal as a local ticket. |

No common public API was found for direct filing across Indian municipalities. Andhra Pradesh PGRS and Chhattisgarh NIDAAN document guest routes without account creation, but that does not guarantee every later step avoids OTP or CAPTCHA. Odisha offers phone-assisted registration, while Dhanbad has a direct form on a non-government host that needs extra verification. Other portals may require phone OTP or login.

## Service directory

All configured app entry points are listed below. Each portal owns its eligibility, fees, availability, and authentication. Many routes provide portal access and guidance rather than complete automation. Links can change.

| Service | Portal / website | Purpose |
| :--- | :--- | :--- |
| First PAN · Form 93 | [onlineservices.proteantech.in](https://onlineservices.proteantech.in/paam/endUserRegisterContact.html) | For an Indian individual who has never had a PAN. Check spelling against your documents. |
| PAN reprint | [onlineservices.proteantech.in](https://onlineservices.proteantech.in/paam/ReprintEPan.html) | Check the address and Protean reprint eligibility before ordering. |
| PAN corrections & services | [www.incometaxindia.gov.in](https://www.incometaxindia.gov.in/en/pan) | Choose the correction route for an existing PAN. |
| Aadhaar centre by PIN | [bhuvan.nrsc.gov.in](https://bhuvan.nrsc.gov.in/aadhaar/) | Find a nearby centre for first enrolment or an in-person update. Check availability before visiting. |
| Download e-Aadhaar | [myaadhaar.uidai.gov.in](https://myaadhaar.uidai.gov.in/genricDownloadAadhaar/en) | Download your electronic copy. Complete verification directly on myAadhaar. |
| Order Aadhaar PVC | [myaadhaar.uidai.gov.in](https://myaadhaar.uidai.gov.in/genricPVC) | Check the delivery details and fee before ordering. |
| Update Aadhaar | [myaadhaar.uidai.gov.in](https://myaadhaar.uidai.gov.in/) | Sign in to see which updates are available online. Some need a centre visit. |
| Aadhaar appointment | [bookappointment.uidai.gov.in](https://bookappointment.uidai.gov.in/) | Choose an enrolment centre and a time on UIDAI. |
| Passport Seva registration | [www.passportindia.gov.in](https://www.passportindia.gov.in/forms/registration) | Register a new account. The passport application follows sign-in. |
| Passport Seva | [www.passportindia.gov.in](https://www.passportindia.gov.in/) | Sign in to apply, renew or check progress. |
| DigiLocker sign up | [accounts.digilocker.gov.in](https://accounts.digilocker.gov.in/v3/signup_request) | Register to access digital documents. Complete verification in DigiLocker. |
| DigiLocker documents | [www.digilocker.gov.in](https://www.digilocker.gov.in/) | Sign in to find issued documents. |
| Driving licence · Sarathi | [sarathi.parivahan.gov.in](https://sarathi.parivahan.gov.in/sarathiservice/) | Choose the state where you want to apply on Sarathi. |
| Vehicle RC · VAHAN | [vahan.parivahan.gov.in](https://vahan.parivahan.gov.in/vahanservice/) | Check your vehicle registration number before proceeding. |
| Voter services | [voters.eci.gov.in](https://voters.eci.gov.in/) | Choose registration, a correction or electoral roll search. |
| CPGRAMS sign up | [pgportal.gov.in](https://pgportal.gov.in/Registration) | Create a CPGRAMS account before lodging a central public grievance. |
| Public grievance · CPGRAMS | [pgportal.gov.in](https://pgportal.gov.in/) | Central grievance system; not a confirmed municipal complaint route. |
| Central pension grievance | [pgportal.gov.in](https://pgportal.gov.in/pension/) | For central government pension grievances. Check your pension authority. |
| Telangana MeeSeva | [ts.meeseva.telangana.gov.in](https://ts.meeseva.telangana.gov.in/) | Find certificate services or check an existing application. |
| Andhra Pradesh PGRS | [pgrs.ap.gov.in](https://pgrs.ap.gov.in/) | Public grievance system; the guest registration option may ask for CAPTCHA. |
| Telangana Prajavani | [prajavani.cgg.gov.in](https://prajavani.cgg.gov.in/) | Check the public grievance options available for your district. |
| Ration card · NFSA | [nfsa.gov.in](https://nfsa.gov.in/portal/appl/) | Choose your state or union territory for ration card applications. |
| National scholarships | [scholarships.gov.in](https://scholarships.gov.in/Students) | Use the student section to register or check your application. |
| Income tax e-Filing | [www.incometax.gov.in](https://www.incometax.gov.in/iec/foportal/) | Sign in to manage tax returns. |
| EPFO member services | [unifiedportal-mem.epfindia.gov.in](https://unifiedportal-mem.epfindia.gov.in/memberinterface/) | Use the EPFO member login directly. |
| PM Kisan | [pmkisan.gov.in](https://pmkisan.gov.in/) | Look for New Farmer Registration or Know Your Status. |
| ABHA health account | [abha.abdm.gov.in](https://abha.abdm.gov.in/) | Create an ABHA number or sign in to your health account. |
| eShram | [eshram.gov.in](https://eshram.gov.in/) | Choose your language and the worker service you need. |
| Find a scheme | [www.myscheme.gov.in](https://www.myscheme.gov.in/search) | Check the scheme and eligibility on myScheme. |
| National Portal of India | [www.india.gov.in](https://www.india.gov.in/services) | Browse the official directory for other departments and state services. |
| Get e-PAN | [onlineservices.proteantech.in](https://onlineservices.proteantech.in/paam/requestAndDownloadEPAN.html) | For a PAN last processed through Protean. Select PAN or acknowledgment number. Check any fees before continuing. |
| Track PAN | [tin.tin.proteantech.in](https://tin.tin.proteantech.in/pantan/StatusTrack.html?language=en) | Select PAN, enter the 15-digit acknowledgment and verify directly on the portal. |

Directory sources: [portals.py](backend/app/agent/portals.py) and Android additions in [build.py](android/build.py). Field adapters live in [assist.js](android/assist.js), [service_browser.py](backend/app/agent/service_browser.py), and [pan_portal.py](backend/app/agent/pan_portal.py).

## Privacy and user control

- Local Android speech processing does not require a paid transcription API. Device speech services and installed voices have their own behavior and availability.
- Location permission is requested only when filing a civic complaint. Microphone permission uses the native dialog on the first mic tap. JanVoice does not request access to the contacts list. The optional Google Play services Phone Number Hint picker offers SIM-associated numbers without a contacts permission; selecting a number fills the phone field directly. A SIM number may be unavailable or outdated, so check the portal field before continuing.
- Complaint text and attachment count are stored in Firestore under the signed-in user's identity. The message is sent only after review and Gmail send consent. Use My complaints to see Gmail's send result. BBMP acknowledgement and case status are unavailable until the authority responds.
- Details entered into a government form go to that portal. Google sign-in is a separate Firebase connection.
- Profile and receipt metadata are encrypted locally. Selected documents remain subject to Android file permissions and the original file's storage.
- OTPs, CAPTCHA, login, payments, and final confirmations remain manual; the app does not bypass portal security.
- The recognized Protean cookie banner currently accepts all cookies, including optional cookies, following the requested workflow. Other banners may need manual action.
- Credentials, signing keys, user databases, personal recordings, and generated APKs are excluded from this source repository.

## Getting started

### Install Android

Use the [website](https://janvoice.web.app) or [latest APK release](https://github.com/Thanusri007/janvoice/releases/latest). Android 10+ is required. ARM64 and x86_64 libraries are included. Android may ask you to permit installation from the downloading browser.

The APK is distributed from the JanVoice GitHub Releases page. This repository contains the source snapshot and documentation.

### Run the website

Install Node.js and npm compatible with the pinned Next.js version.

```powershell
git clone https://github.com/Thanusri007/janvoice.git
cd janvoice/frontend
npm ci
npm run dev
```

Open `http://localhost:3000`. For static export, configure your own Firebase environment values and run `npm run build:firebase`. Review `firebase.json` and `.firebaserc` before deployment. Static hosting does not deploy the Python API or speech models.

### Optional local backend

On Windows, install Python and Node.js, then run from the repository root:

```powershell
Copy-Item .env.example .env
.\scripts\setup.ps1
.\backend\.venv\Scripts\python.exe .\scripts\download_tts_models.py
.\scripts\start.ps1
```

Setup installs dependencies and downloads Whisper and regional models. Allow substantial disk space and time. Review the setup script if you only need the website. The default API runs locally; cloud deployment needs separate configuration and may incur costs.

### Cloud complaint service

The deployed API runs at `https://janvoice-complaints.janvoice-complaints.workers.dev`. It uses Cloudflare Workers Free, the `janvoice-civic-2026` Firebase project, and Firestore in `asia-south1`. Firestore rules deny direct app access; the Worker verifies Firebase Google sign-in and uses its server-held service account secret to read and write only the signed-in person's complaint collection. The `FIRESTORE_ACCOUNT` key is stored as a Cloudflare secret and is never committed.

To deploy a Worker update, install Node.js 22+, run `npm ci` inside `worker`, and run `npx wrangler deploy` while signed in to the JanVoice Cloudflare account. Keep `FIRESTORE_ACCOUNT` set as a Worker secret. Deploy Firestore rules from the repository root with `firebase deploy --only firestore:rules --project janvoice-civic-2026`. The Android app requests Gmail send permission only when the citizen confirms a complaint. Public distribution of Gmail API access can require Google's OAuth app verification.

### Build Android

The packaging scripts currently target Windows. Prepare Java 17, Python, Node.js, Android SDK/build-tools 37.0.0, Gradle 9.6.1, CMake, and Ninja. Set `ANDROID_HOME`; optionally set `JANVOICE_GRADLE` or `JANVOICE_NDK` for custom installations.

1. Run `npm ci` inside `frontend` for bundling dependencies.
2. Install backend Python requirements in a virtual environment; the build imports the shared service directory.
3. Run `android/prepare.ps1` to fetch whisper.cpp, the quantized model, Android NDK, and CLDR data.
4. Add your own Firebase Android application's `google-services.json` to `android/`. Enable Google sign-in and register the signing certificate if using authentication.
5. From the root, build with:

```powershell
.\backend\.venv\Scripts\python.exe .\android\build.py
```

Output: `output/android/JanVoice.apk` and a SHA-256 file. Signing material lives outside this repository. Keep it private and backed up: updating an installed app requires the same signing identity. A fresh clone does not include the original release key.

## Repository guide

```text
janvoice/
├── android/          App, voice journey, portal adapters, build scripts
├── frontend/         Next.js site, assets, desktop workflow components
├── backend/          Optional API, speech, browser, storage, tests
├── scripts/          Setup, model downloads, start/stop helpers
├── docs/             Project visuals and publishing notes
├── firebase.json     Static hosting configuration
├── firestore.rules   Database access rules
└── .env.example      Configuration template
```

## Verification and current limits

The portal fixtures check form detection, OTP prompts, receipt references, and supported PAN fields. The language flow checks simulate the Android bridge for all eight languages and selected civic routes. They do not verify real microphone recognition or submit a live complaint. Each government portal can change independently, and not every route has been checked on a physical phone.

After installing dependencies, run relevant checks:

```powershell
# In frontend/
npm test

# From the repository root
node android/journey-checks.cjs
node android/portal-checks.cjs
.\backend\.venv\Scripts\python.exe -m pytest backend/tests
```

Some backend speech checks require downloaded models. The release asset is attached to the [latest GitHub release](https://github.com/Thanusri007/janvoice/releases/latest).

## Credits and contributions

Built on OpenAI Whisper, whisper.cpp, sherpa-onnx, Piper, Unicode CLDR, Android, Next.js, React, FastAPI, Firebase, and the dependencies above. Government portals and marks belong to their owners. JanVoice is an independent assistance project.

Models, fonts, artwork, and dependencies retain their respective terms. This repository does not add a blanket license grant for all included material. Check provenance and licenses before redistribution.

For bug reports, include the app version, Android version, selected language, service, and failing step. Use invented examples and redact identity numbers, OTPs, receipts, and personal documents.

# JanVoice for Android

## Goal

A citizen picks a language, describes a need, and names their state. JanVoice opens the matched official service in a touchable 16:9 window. A microphone and a short spoken instruction sit below it. There is no service directory to navigate.

## Build order

1. **Package the app.** Reuse the wave logo, dark background, cream and lilac text, blue actions and JanVoice display type. Start with a short loading screen while the language data and local speech engine prepare. Keep the eight existing languages.
2. **Prepare speech.** Package a multilingual Whisper model and Android native runtime. Load it away from the UI thread. Use the phone's speech output for prompts. Allow spoken corrections, show the prompt on screen and link to Android speech settings when a voice is missing. Keep credentials out of the package.
3. **Route the request.** Listen for the task before asking for the state. Ask a short clarification for ambiguous requests. Use verified national entry points and state pages where known. Never invent an address or silently guess an authority.
4. **Open the official page.** Use a real Android WebView in a 16:9 panel. Allow touch, zoom, expand, back and an external browser fallback. Show the actual host. Keep the privileged voice interface separate from the untrusted portal.
5. **Guide and fill.** Inspect visible controls only on supported origins. Prompt for one recognized field, suggest an English spelling or formatted number, then let the citizen confirm or correct it. Fill the matching field, check the value, and advance to the next empty field. Restrict navigation to recognized non-final Next actions. Stop on unknown layouts.
6. **Hand over private steps.** Explain OTP, CAPTCHA, password, payment, consent and final submission in the chosen language. Keep those actions on the official page. Never read messages, retain identity values, or claim success without an official result. Let the person finish and clear the session.
7. **Build and deliver.** Sign a release APK with an update key outside the project. Publish the signed file and checksum on GitHub Releases. Replace the web flow and sign-in buttons with a direct APK download. Deploy static hosting only to janvoice.web.app using the selected Firebase account.
8. **Owner testing.** The owner will try the APK on their phone. This pass produces the build without running the application, installing it, or running tests.

## Scope

Mobile WebView support, portal availability and permissions vary. The assistant needs internet for official sites. Support depends on the recognized fields on the current page. Some tasks require an in-person visit. The phone should show the official page and let the user continue directly whenever assistance cannot proceed.

## Implementation record

The release targets Android 10 and newer on ARM64 and x86-64. The Android package ID is `org.janvoice.assist`. The voice flow requires no account or running laptop. Optional Google sign-in uses Firebase Authentication and Android Credential Manager. Whisper Base Q5_1 runs on the CPU. Android supplies text-to-speech and may need an installed voice or a connection. The APK uses the same service directory and field selectors as the desktop code at build time.

- `android/src/MainActivity.java` owns the two WebViews, audio capture, permissions, speech output, trusted navigation and session cleanup.
- `android/native.cpp` loads the bundled model and transcribes one utterance at a time. Audio stays in memory.
- `android/mobile.ts` manages language, task, state, prompts, field review and explicit confirmation. State names come from Unicode CLDR. Keyword matching routes known services. There is no general-purpose browser agent or Gemini integration.
- `android/assist.js` inspects recognized controls. The helper uses packaged paths and selectors, returns a stage and field identifier, and checks each write. The official site receives approved values. Unexpected pages require manual interaction. A new PAN application needs the user to confirm eligibility for the form.
- The app never generates a government reference number. Keep receipts from the official portal. Passwords, OTP, CAPTCHA, consent, payment and final submission are manual. External browser handoff opens the service entry point in a separate session.

## Rebuilding

From this checkout on Windows use `backend\.venv\Scripts\python.exe android/build.py` with the frontend packages installed. The build requires PowerShell 7, JDK 21, Gradle 9.6.1, Node, CMake, Ninja, Android SDK platform android-37.0, build tools 37.0.0 and NDK r28c. Set ANDROID_HOME to the SDK directory. For a clean checkout, prepare dependencies with `pwsh -File android/prepare.ps1` first. Set JANVOICE_GRADLE to the Gradle executable if it isn't on PATH or in the local wrapper cache. Fetch the Android client configuration with `firebase apps:sdkconfig ANDROID 1:932338865456:android:b74b0b23a9708e4cd5e4f5 --project janvoice-civic-2026 --out android/google-services.json` under the project account.

Build output goes to `output/android/JanVoice.apk` and `output/android/JanVoice.apk.sha256`. Keep a secure backup of the original signing key and credentials outside the project. The password file under the current user's .android/janvoice-release directory is protected by Windows DPAPI. It is tied to the Windows user profile. Future releases need the same key and a higher version code.

## Owner checks pending

Try the first run and language voices on your target phone. Start with a non-sensitive request for an Aadhaar centre by PIN code. For Telugu PAN, try “నాకు కొత్త పాన్ కార్డు కావాలి” and “తెలంగాణ”. Check the domain, form selection, a spelling correction, voice confirmation, manual takeover, rotation, reconnect and end session before entering real information. This build was not launched or tested.

## Version 1.1.0 changes

| Gap in 1.0 | Implementation |
| --- | --- |
| Some sites used the narrow phone layout | Request the desktop site and lay it out at 1,280 CSS pixels before scaling to the interactive 16:9 panel. Pinch or expand to inspect small print. A site can still enforce its own layout. |
| The microphone disappeared or the assistant asked for typing | Keep the mic visible. Pulse only after audio capture starts. Show processing separately. Tap the speaker to replay a prompt. No keyboard fallback in the assistant. Device settings are available for missing microphone permission or Android speech output. |
| Form changes could go unnoticed | Check for a changed field or verification screen every 1.8 seconds between turns. Recognize known selectors and a narrow set of unambiguous English labels. Ignore hidden and read-only inputs. |
| It was hard to see what changed | Show the English suggestion first. After spoken approval, highlight the written field briefly before moving on. Review the actual form, especially names. |
| Portal login and private steps needed clearer guidance | Explain mobile login, OTP, CAPTCHA, consent and payment in the selected language. During manual steps, tapping the microphone checks the page without recording. Complete the final submission yourself. |
| No previous sessions | Store the last 15 distinct service, state and language combinations with dates in app-private local preferences, separated by user. Open or remove an item from the profile. Reopening starts a fresh portal visit. History excludes form values, audio, passwords, cookies and tokens. |
| No Android profile | Offer optional Google sign-in with Firebase Auth and Credential Manager. Guest mode remains available. Google sign-in is independent of the portal's login. No cloud history sync. |

The public download page stays accessible without signing in. Hosting and Google authentication use the existing Firebase project with billing disabled. The APK is served from GitHub Releases. No paid model API is required.

### Device checks left for the owner

Try sign-in and sign-out, separate guest history, reopening and deleting an entry, microphone permission recovery, and switching between compact and expanded views. Confirm an English spelling by voice, watch the highlight and check that the next prompt matches the field. On a manual step, keep private information out of speech. These device and portal checks have not been run.

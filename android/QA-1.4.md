# JanVoice 1.4.0 verification · 13 December 2026

## Results

| Check | Observed |
| --- | --- |
| Release artifact | Android v3 signature verified. SHA-256 036e2023a95b446bbeb8b41420e180a5ab1e44eb35b65d79bd7764a271c3f51a. Installed as an update on Android 15 x86_64. Debug WebView switch and temporary audio hook removed. |
| Automated | Run node android/portal-checks.cjs and node android/journey-checks.cjs after building. 29 portal fixture checks passed. Journey suite passed for eight language starts, Telugu practice, correction, date validation, summary, service routing and simulated network events. |
| Telugu audio | Sent synthetic Telugu audio directly into the Android Whisper decoder on an instrumented build. Initial decode produced Tamil. With a language prompt and reduced audio context for short clips, romanized output reached the state question in 5.5 seconds. One sample cannot establish recognition accuracy. |
| Live registration | In the instrumented app, supplied transcripts at the recognizer boundary. Verified Form 93 and Individual in the official page, first and last name in English, middle skipped, date, email and mobile. Impossible date rejected. Stopped at CAPTCHA. Repeated with saved answer, declined and replaced first name. |
| Practice | All 18 steps reached with injected transcripts and taps, including a review of eight entered values. Later pages are instructional simulations. |
| Records | Saved, reopened and deleted a guest profile and test receipt. Saved-image scanner read first name, surname, email and postal code on the wider sample. Earlier image yielded a truncated email and missed postal code. Verify suggestions before saving. |
| Tracker | Telugu command opened the live Protean tracking page. No acknowledgment or status was queried. |
| Release smoke | Opened Telugu practice, advanced, backgrounded and resumed at step 2. Back returned to language selection. Large text enabled. No app crash or ANR seen in exit history. |
| Performance | Android gfxinfo showed 53 of 149 janky frames during instrumented form, scanner and dialog interaction. Median 18 ms, p95 61 ms. Release startup and practice entry sample had 15 of 47 janky frames. These workloads differ and cannot establish an improvement percentage. |

## Still to verify

Use a physical Android phone to check microphone quality, Telugu speech output, TalkBack, real network interruptions, camera capture, linked receipts and Google account isolation. Test the remaining official pages only with a legitimate applicant. The live test did not reach token generation, identity or OTP checks, address, officer selection, document upload, preview, payment, signature, submission, acknowledgment or status. No real application was filed.

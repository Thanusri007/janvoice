# Telugu voice checks · 13 December 2026

## How these checks ran

An Android 15 x86_64 emulator ran an instrumented build. Synthetic speech from Telugu Piper voices replaced the microphone samples, with 16 kHz PCM passed through the APK's native Whisper decoder and regular result handler. The live checks did not inject transcripts. Separate offline regression tests use predefined strings. The production build excludes the PCM reader and WebView debugging.

## Observations

- Spoken కొత్త పాన్ and అవును opened Protean Form 93 and selected Individual. Ravi was recognized correctly with one voice and incorrectly with others. After confirmation the live first-name field contained RAVI. Middle name was skipped by touch. Surname trials were unreliable. Duplicating the first name triggered a real single-name validation alert. The build now provides a Telugu explanation for this alert. No contact or identification details were submitted.
- Spoken పాన్ డౌన్లోడ్ decoded as PAN DOWNLUD and reached the Protean e-PAN form after confirmation. Verified the fields on the live page. Field mapping was tested separately against local markup.
- Spoken ఆధార్ డౌన్లోడ్ decoded as Adar down low or Adha Download. After the routing changes both were recognized. UIDAI redirected to the main page and twice reported errors when opening Download Aadhaar. A later attempt timed out. No Aadhaar number, OTP or CAPTCHA was supplied.
- National services have a continue option because the fallback model misrecognized Telangana in several audio trials. No device with an installed te-IN recognition pack was available to exercise the preferred Android engine.
- Short fallback speech turns took roughly five seconds on this emulator including a 500 ms observation delay. Android gfxinfo showed 75 janky frames out of 167 during an instrumented multi-page run. This is not a phone benchmark.
- Run node android/portal-checks.cjs and node android/journey-checks.cjs after packaging. The live test did not verify production microphone input, successful downloads, later registration pages, payment or submission.

## Signed release

The 76,037,107-byte APK passed Android signature verification, installed on the emulator, opened the Telugu screen, activated the microphone and recovered from silence with a Telugu retry prompt. No crash or ANR appeared in the exit history. Startup and language selection produced 11 janky frames of 44 on the emulator. The signed release contains no speech fixtures or separate Telugu pack.

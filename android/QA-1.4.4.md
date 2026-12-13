# JanVoice 1.4.4 · Telugu date and number checks

- Android 15 emulator, synthetic Telugu audio passed to native Whisper in an instrumented APK. Used the practice form to isolate speech and confirmation. Earlier fields were advanced by scripted responses.
- One recording produced 15/08/1998. Three recordings produced 15, 15/08 and 15/08/2001. Separate single-digit clips produced 1 followed by 15. Some other recordings were garbled or timed out. The test does not establish general microphone accuracy.
- Journey suite checked all eight digits across eight turns, Telugu numerals, month names, leap dates, future dates, backtracking, and repeated zeros in a mobile number.
- Portal suite passed 53 checks including DD/MM/YYYY in a text input and YYYY-MM-DD in an HTML date input. Local forms were used, without entering personal data on live sites.
- Android signature and SHA-256 verified. Installed version 1.4.4 and opened Telugu. The production build excludes the audio test hook.

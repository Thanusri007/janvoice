# JanVoice 1.4 release plan

The primary journey is a Telugu speaker applying for a first PAN. Preserve direct access to the visible official page, with user control over logins, verification, consent, fees and submission.

| Order | Work | Acceptance check |
| --- | --- | --- |
| 1 | Add spoken commands for repeat, back, review, help and tracking. | Commands do not get inserted as names. |
| 2 | Review the current session in the chosen language with a private reveal step. | Every field that JanVoice filled appears, corrections are reflected and secrets are excluded. |
| 3 | Scan documents with local OCR. | Choose a photo or take one, review suggested fields and explicitly save only desired values. |
| 4 | Explain recognized page sections, verification and errors. | Check labels and validation messages on sample forms, including unknown layouts. |
| 5 | Save approved profile details using Android Keystore, isolated per user. | Reopen, reuse with confirmation, delete, and check guest separation. |
| 6 | Save an official acknowledgment number and optional receipt locally. | Reopen, view and delete without inventing a number. |
| 7 | Add a same-device helper view for a trusted person. | Helper sees the current task and guidance, without access to saved private data in the helper view. |
| 8 | Handle offline and interrupted requests. | Preserve the live form when possible. Give recovery instructions for token-based resume, never replay submissions. |
| 9 | Explain errors in the selected language. | Invalid values stop progression. Unrecognized errors prompt visual review. |
| 10 | Open official tracking by voice. | Show saved references and route to the provider. Status comes from the provider. |
| 11 | Provide a separate, offline PAN practice journey. | Test Telugu setup, contact information, details, address, officer, proof selection, review, simulated verification and finish. Never issue an official receipt in practice. |
| 12 | Improve TalkBack navigation, large text and responsiveness. | Check accessible names, focus, announcements, orientation, back, resume and repeated navigation. |
| 13 | Build, measure and publish. | Run local checks, Android emulator checks and live first-form checks. Verify signing, publish APK and checksum, update Firebase download. |

## Evidence boundaries

Record live versus simulated checks separately. No legal application, payment, account creation on a government site or private document upload is part of QA. Portal popups and cross-domain steps may require opening the provider in a browser. Keep the existing free deployment architecture.

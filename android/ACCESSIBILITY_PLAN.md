# JanVoice 1.3 implementation and checks

1. Make reading easier with one persistent switch for larger text, slower narration, longer pauses and a larger portal view. Keep standard desktop mode available.
2. Reduce work on unchanged pages. Avoid interrupting answers or dropping the current question when a delayed response arrives. Recover from failed page loads and renderer exits.
3. Recognize common post-registration instructions. Keep verification, document choice, fees, declarations and submission under the applicant's control.
4. Check sample screens locally for ambiguous fields, skipped fields, private inputs, next buttons, document steps and dates. Run the APK on Android 15 through orientation changes, permission changes, navigation and repeated portal openings.
5. Verify the signed release and publish with measurements. Distinguish the live first form from later steps checked with synthetic pages. No real application, payment or new PAN registration is part of testing.

## Observations

- Android 15 emulator, 1080 × 2400. The reading preference persisted across an APK update. History reopened the Telugu PAN entry point. Rotation formerly collapsed the wide view to zero height. After the CSS change the live portal and prompts appeared alongside each other.
- A diagnostic build received text at the speech recognition output. The official first form retained RAVI, KUMAR and 15/08/1998. The app rejected 31/02/2000. The portal cookie notice was handled manually. Returning from the background preserved the current prompt.
- Run `node android/portal-checks.cjs` after packaging. These 25 local assertions use a simulated DOM with mocked visibility. They do not validate live form layouts or later PAN pages.
- The signed APK passed Android signature verification. No verification code, document, payment or application was sent. No microphone accuracy, physical phone performance or real account login claim is made.
- Remaining device work includes large text with TalkBack, document chooser behavior on an eligible application, live identity verification, and full application receipt recovery. See [Protean's procedure](https://tinpan.proteantech.in/services/pan/form-form_93-form_94.html).

## Navigation timing

On a fresh Android 15 emulator using the laptop GPU, each of the eight languages was selected and then closed with Android Back. Microphone permission was denied to exercise recovery. A screenshot was taken after each selection. The process ID stayed constant throughout each run. Before moving speech configuration off the UI thread and avoiding redundant storage cleanup, Android reported a median of 105 ms and a 90th percentile of 250 ms for 30 frames. The repeat measured 34 ms and 117 ms across 25 frames. Android still classified 20 of those frames as janky. This small sample describes screen switching only. It cannot predict frame times on a physical phone, speech processing latency or portal network speed.

## Follow-up candidates

- Add a spoken summary of the current page with an opt-in privacy setting for reading back personal data.
- Add a localized receipt guide and instructions for returning with the temporary Protean token.
- Offer a separate offline practice form with no connection to an official website.
- Validate TalkBack focus, low vision zoom and voice availability on representative entry-level Android phones.

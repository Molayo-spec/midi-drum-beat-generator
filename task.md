# Task List - Export Session MIDI

- [x] Implementation
  - [x] Create `src/utils/sessionMetadata.ts` (Calculates densities, velocities, intensities, hints, and builds JSON schema)
  - [x] Create `src/utils/sessionMidiExport.ts` (Builds Format 1 3-track MIDI, exports, and runs robust reverse validation parser)
  - [x] Modify `src/utils/bassStorage.ts` (Add optional fields `appliedTimingLabel` and `previewKit` to `DrumSnapshot`)
  - [x] Modify `src/app/page.tsx` (Save optional parameters in `DrumSnapshot`)
  - [x] Modify `src/utils/i18n.ts` (Add English and Korean translation keys)
  - [x] Modify `src/components/BassControlPanel.tsx` (Insert Export Session MIDI button and details)
  - [x] Modify `src/app/bass/page.tsx` (Trigger `exportSessionMidi` and display notifications)
- [x] Verification and Validation
  - [x] Run `npm run lint` and verify 0 issues
  - [x] Run `npm run build` and verify successful compilation
  - [x] Verify formatting with `git diff --check`
  - [x] Verify Session MIDI validation output logs in Console (PASS)
  - [x] Confirm no regressions in standalone Drum and Bass MIDI exports (PASS)
  - [x] Verify playback timing/scheduler are unaffected in `/bass` page

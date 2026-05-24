# Task List - Stability & Abuse QA

- [x] Inspection & Fixing
  - [x] Merge duplicate client mount useEffects in `src/app/page.tsx`
  - [x] Implement safe `safeStorage` wrapper with try-catch and SSR guards
  - [x] Secure BPM updates with integer clamping
  - [x] Prevent Transport Abuse race conditions by querying engine state synchronously
  - [x] Add guard and error toast for empty manual saved pattern loading
- [x] Abuse QA
  - [x] Transport Abuse testing
  - [x] BPM Abuse testing
  - [x] Pattern Length transition checks
  - [x] Variation & Preset consecutive clicks
  - [x] Grid Editing click/drag pointer-events checks
  - [x] Safe fallback for missing local storage values
- [x] Verification
  - [x] Run lint checks
  - [x] Confirm production build success
  - [x] Verify no trailing whitespaces
  - [x] Confirm MIDI export validation passes

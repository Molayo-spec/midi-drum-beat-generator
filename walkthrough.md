# Walkthrough - Indie Pop Preset & Pop Groove Expansion

This walkthrough documents the musical expansion made to the MIDI Drum Beat Generator, adding the Indie Pop preset and two new pop timing grooves.

## Changes Made

### 1. Indie Pop Preset
#### [MODIFY] [presets.ts](file:///e:/Atestapp/src/utils/presets.ts)
- Added `indiepop` preset to `GENRE_PRESETS` with:
  - Recommended tempo: 104 BPM
  - Kick: steps 1 (112), 7 (88), 11 (96), 14 (78)
  - Snare: steps 5 (108), 13 (112), 15 (38)
  - Closed Hat: steps 1 (88), 3 (58), 5 (82), 7 (60), 9 (86), 11 (58), 13 (84), 15 (62), 16 (50)
  - Open Hat: step 16 (72)
  - Clap: step 13 (55)

### 2. Pop Tight & Pop Bounce Grooves
#### [MODIFY] [groove.ts](file:///e:/Atestapp/src/utils/groove.ts), [page.tsx](file:///e:/Atestapp/src/app/page.tsx)
- Added `pop-tight` and `pop-bounce` groove types.
- Implemented `pop-tight` offset rules:
  - Kick: 0 or -1
  - Snare: +1
  - Clap: +1
  - Closed Hat: -1, 0, or 1
  - Open Hat: 1 or 2
- Implemented `pop-bounce` offset rules:
  - Kick: 0 or -1
  - Snare: +2
  - Clap: +2 or +3
  - Closed Hat: 강박 (+1 or 0), 약박 (-1 or +2)
  - Open Hat: +2 or +3
- Registered the new grooves in `page.tsx` label mappings.

### 3. Indie Pop Fill & Variations Override
#### [MODIFY] [variations.ts](file:///e:/Atestapp/src/utils/variations.ts)
- Configured custom fill rules for `indiepop` (soft snare pickup, kick support, very soft open hat).
- Configured custom variation probability rates for `indiepop` (low-to-medium rates of 0.15).

### 4. UI integration & Localization
#### [MODIFY] [i18n.ts](file:///e:/Atestapp/src/utils/i18n.ts), [ControlPanel.tsx](file:///e:/Atestapp/src/components/ControlPanel.tsx)
- Added localized translations for name, description, and hover details of `indiePop`, `popTight`, and `popBounce` in Korean and English.
- Placed the Pop Tight and Pop Bounce buttons in the ControlPanel's Genre Groove presets grid.

---

## Verification Results

### Build & Code Health
- **Lint Validation**: `npm run lint` passes with 0 warnings/errors.
- **Production Build**: `npm run build` compiles successfully.
- **Git Format Validation**: `git diff --check` passes with no trailing whitespaces.
- **MIDI Export Validation**: Verified that all MIDI structure and validation checks pass successfully.

---

## Next Planned Phase: Bassline Synth MVP

This planning memo outlines the implementation strategy for the upcoming synth/bassline features.

### Direction
- **Isolated Component / Module**: Investigate adding a dedicated page (e.g. `/synth` or `/bass`) or keeping it as an isolated module within the existing setup to avoid overloading the current drum grid UI.
- **Drum-Aware Bass Recommendations**: Analyze the active drum grid pattern to suggest harmonious basslines (e.g. kick alignment, groove synchronization).
- **Scale-Locked Bass Generator**: Initial MVP will target bassline generation instead of a full polyphonic synth.

### Core Targets
- **Key & Scale Selectors**: Users can choose a Key (e.g., C, G, A) and Scale (e.g., Minor, Major, Pentatonic).
- **Bass Pattern Grid**: 16/32/64 step bass sequencing grid aligned with the drum grid.
- **Simple Synth Preview**: Built-in simple Web Audio synth to play back the bassline.
- **Bass MIDI Export**: Export bassline MIDI notes on a separate MIDI channel or track.

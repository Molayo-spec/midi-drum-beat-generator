# MIDI Drum Beat Generator — Release QA Checklist

This checklist documents the critical validation paths to be verified by QA/development teams before every release.

## A. Drum Page Basic
- [ ] App loads without console error
- [ ] KO/EN toggle works
- [ ] Language persists after refresh
- [ ] BPM control works
- [ ] Play / Stop works
- [ ] StickyCompactGrid stays fixed while scrolling
- [ ] Save Pattern works
- [ ] Load Pattern restores saved state

## B. Drum Grid
- [ ] 16 steps works
- [ ] 32 steps works
- [ ] 64 steps works
- [ ] Bar selector works
- [ ] Copy current bar works
- [ ] Paste current bar works
- [ ] Duplicate Bar 1 to all works
- [ ] Clear current bar works
- [ ] Velocity brightness / mini bar visible
- [ ] Offset dot visible
- [ ] Tooltip shows step / velocity / offset

## C. Presets / Grooves
- [ ] Rock preset
- [ ] Hip-hop preset
- [ ] Trap preset
- [ ] Funk preset
- [ ] EDM preset
- [ ] Ballad preset
- [ ] Reggaeton preset
- [ ] Indie Pop preset
- [ ] Pop Tight groove
- [ ] Pop Bounce groove
- [ ] Swing / groove reset works

## D. Variation / Fill
- [ ] Apply Bar Variation works at 16 steps
- [ ] Apply Bar Variation works at 32 steps
- [ ] Apply Bar Variation works at 64 steps
- [ ] Apply Fill modifies only intended fill region
- [ ] Core kick/snare pattern is not destroyed
- [ ] MIDI validation remains PASS after variation/fill

## E. Drum Preview
- [ ] Preview sound plays normally
- [ ] Open Hat sounds like hat, not just noise
- [ ] Closed Hat choke works
- [ ] No stuck sound after Stop
- [ ] Play/Stop spam does not break audio
- [ ] No unexpected scheduler logs on other pages

## F. Bass Page
- [ ] Create Bassline from Drum page works
- [ ] /bass loads drum snapshot
- [ ] Key selector works
- [ ] Scale selector works
- [ ] Sound preset Sub / Pluck works
- [ ] Generator strategy active state works
- [ ] BassGrid note labels visible
- [ ] Bass preview has no click at bar boundary
- [ ] Strategy change during playback has no tick/click

## G. Combined Drum+Bass Preview
- [ ] Bass Only mode works
- [ ] Drum + Bass mode works
- [ ] Mode switching during playback has no click
- [ ] 16-step loop is 1 bar
- [ ] 32-step loop is 2 bars
- [ ] 64-step loop is 4 bars
- [ ] Missing drum snapshot fallback works

## H. MIDI Export
- [ ] Drum MIDI export works
- [ ] Drum MIDI validation PASS
- [ ] Bass MIDI export works
- [ ] Bass MIDI validation PASS
- [ ] Session MIDI export works
- [ ] Session MIDI validation PASS
- [ ] BandLab imports session MIDI correctly
- [ ] Track 1 = Drums / Channel 10
- [ ] Track 2 = Bass / Channel 1
- [ ] Track 0 metadata contains MDBG_META_JSON:v1

## I. Build / Code Quality
- [ ] npm run lint PASS
- [ ] npm run build PASS
- [ ] git diff --check PASS
- [ ] git status clean after commit

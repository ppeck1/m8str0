# M8str0 Score And WAV Export

M8str0 exports source patches, deterministic score artifacts, MIDI files, and
real-time master WAV captures. These exports are M8str0 features, not a
dependency contract for any one downstream project.

## Export Types

| Action | Output | Purpose |
| --- | --- | --- |
| Export | `<patch>.m8patch` | Source patch for reload, sharing, and review |
| Score | `<patch>.m8score.json` | Deterministic score audit for direct sequencer pitch voices |
| Score | `<patch>.mid` | Standard MIDI handoff for DAW, notation, or agent review |
| Record WAV | `<patch>_<bars>bars_<bpm>bpm.wav` | Real-time stereo master capture from the transport grid |

## Score Rules

The score compiler exports direct pitch voices only:

```text
Sequencer.out_value -> Oscillator.in_freq
```

Each compiled voice expands across the patch loop length and records beat
position, duration, Hz, MIDI note number, note name, and rests. Sequencers that
are not directly wired to oscillator frequency inputs are reported as warnings
in the JSON file and are not written as MIDI notes.

The score JSON schema is `m8str0.score.v1`. It records the source patch
identity, transport settings, export capabilities, compiled voices, and
warnings. Runtime audio conversion is intentionally external; M8str0 does not
produce OGG or other deployment formats directly.

## Master WAV Rules

`Record WAV` captures the browser master output in real time. It is locked to
the transport grid:

- If transport is stopped, M8str0 starts playback from beat 0 and records from
  the loop head.
- If transport is already playing, capture starts at the next bar boundary.
- Capture length is `Bars * beatsPerBar * 60 / BPM + Tail`.
- The resulting filename includes bar count and BPM.
- Peak and clipped sample count are reported in the transport bar after
  download.

This is not an offline renderer. Keep the WAV as the master, then use an
external converter when a runtime needs OGG, MP3, FLAC, or another delivery
format.

## Example Target: Coheronia Adaptive Suite

The bundled `coheronia-adaptive-suite.m8patch` is retained as a sample patch
and example target contract. It is useful for checking 72 BPM / 16-bar export
behavior, but Coheronia is not waiting on M8str0 and M8str0 should not be
tracked as a Coheronia runtime dependency.

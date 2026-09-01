# Coheronia Adaptive Suite Example

This note records the historical Coheronia-shaped export target for M8str0.
It is an example/sample contract, not an active dependency: Coheronia is not
waiting on M8str0, and M8str0 export work should be closed out as standalone
M8str0 functionality.

For the current generic export contract, see [`EXPORTS.md`](EXPORTS.md).

## Example Contract

- Sample patch: `current/public/coheronia-adaptive-suite.m8patch`
- Loop shape: 72 BPM, 4/4, 16 bars, 64 beats, 53.333 seconds
- Key family: D Dorian or compatible pentatonic material
- Source patch export: `.m8patch`
- Score export: `.m8score.json`
- MIDI export: `.mid`
- Master capture: stereo PCM WAV, browser `AudioContext` sample rate, 16-bit
  output, peak/clipping status shown after capture
- Runtime conversion: external. M8str0 does not render OGG directly.

## Example Workflow

1. Run M8str0 from `current/`.
2. Load the `Coheronia Adaptive Suite` sample.
3. Edit sequencer notes and arrangement in the graph.
4. Use `Export` to save the source `.m8patch`.
5. Use `Score` to save:
   - `<patch>.m8score.json`
   - `<patch>.mid`
6. Set `Bars` to `16`, `Tail` to `0`, then use `Record WAV` for the loop
   master. Recording starts at beat 0 when stopped, or at the next bar when
   already playing.
7. Check the toolbar status for peak and clipped sample count. Leave headroom;
   any clipped samples require a level fix and re-record.
8. Convert approved WAV masters externally if a downstream runtime needs OGG or
   another deployed audio format.

## Score Export Rules

The score exporter compiles direct pitch voices only:

```text
Sequencer.out_value -> Oscillator.in_freq
```

Each compiled voice expands across the patch loop length and records beat
position, duration, Hz, MIDI note number, note name, and rests. Non-direct
pitch modulation is reported as a warning in the JSON so agents can review
what did not become MIDI.

The JSON file is the audit trail. The MIDI file is for DAW audition, notation,
and agent-to-agent handoff.

## Master WAV Rules

`Record WAV` captures the browser master output in real time. It is
loop-locked to the transport grid:

- If transport is stopped, M8str0 starts playback from beat 0 and records from
  the loop head.
- If transport is already playing, capture starts at the next bar boundary.
- Capture length is `Bars * beatsPerBar * 60 / BPM + Tail`.
- The resulting filename includes bar count and BPM.
- Peak and clipped sample count are reported in the transport bar after
  download.

This is not an offline renderer and it does not produce OGG directly.

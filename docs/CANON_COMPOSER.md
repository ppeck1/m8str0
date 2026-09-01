# CANON Composer

The Composer is an optional planning layer above M8str0's graph and audio
engines. It does not treat CANON as a universal music-quality score. The user
defines the preserved goal and invariants; a deterministic generator proposes
three possible section transitions; the governor reports why a candidate is
admissible, corrected, rejected, or selected.

```text
CompositionSpec
      │
      ▼
seeded candidate generator F
      │
      ├── recall
      ├── develop
      └── contrast
      │
      ▼
CANON assessment + constraint projection ΠK
      │
      ▼
CompositionPlan (sections, states, decisions, ScoreEvents)
      │
      ▼
CompositionPlayer → M8str0 master gain/analyser → audio
```

## Current operational meanings

- `Cₓ`, cross-plane coherence: agreement among motif identity, energy/density
  loading, and the chosen transformation's structural continuity.
- `Aₛ`, accessible futures: a bounded estimate of how many useful transitions
  remain after the current choice. It is not the complete musical state-space.
- `Ωᵥ`, headroom: remaining margin after energetic, density, and spectral load.
- `Π`, pressure: the estimated correction burden required to keep the
  transition within the declared trajectory.

All values are normalized heuristics exposed for inspection. They are inputs
to a decision, not claims of objective musical value.

## Two orientations

The transverse view is a cross-section through the current state. Its radar
combines musical and CANON dimensions while concentric phase rings show beat,
phrase, section, and form position.

The side view is longitudinal. It places form, harmony, voice events, energy,
density, spectrum, and CANON metrics on one shared time axis. Clicking it seeks
the inspection playhead.

## Determinism and overrides

The same specification, seed, and candidate overrides produce the same
sections, events, states, and decisions. `generatedAt` is intentionally the
only volatile plan field. Selecting a different candidate regenerates the
downstream trajectory and persists the override in the optional patch
`composition` attachment.

## Runtime separation

`GraphRuntime` remains the frame-rate continuous-CV evaluator. Structured
composition state never enters `PortBus`. `CompositionPlayer` schedules notes
directly against `AudioContext.currentTime` and uses M8str0's master output and
analyser chain. This keeps symbolic planning, musical event timing, continuous
control, and audio-rate rendering at their appropriate cadences.

## Review outputs

- **Plan + MIDI** exports the serializable `CompositionPlan` audit trail and a
  Standard MIDI File with separate melody, bass, pad, and pulse tracks.
- **Capture WAV** schedules the complete plan from beat zero and records the
  same M8str0 master chain used for auditioning. Capture is intentionally real
  time so Web Audio envelopes and the audible renderer stay identical.
- Exporting the surrounding `.m8patch` preserves the spec, plan, and candidate
  overrides in its additive 1.1 `composition` attachment. Version 1.0 patches
  are normalized to 1.1 on import without changing their graph data.

## Verification

From `current/`:

```bash
npm run test:composer
npm run lint
npm run build
```

The composer verification checks deterministic output, event bounds, four
rendered voices, exactly one selected future per decision, normalized metrics,
candidate-override behavior, MIDI structure, and patch 1.0 migration for every
built-in song.

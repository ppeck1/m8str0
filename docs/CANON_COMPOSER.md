# CANON Composer

The Composer is a deterministic planning layer above M8str0's graph and audio
engines. It models composition as a constrained, path-dependent, multiscale
trajectory. It does not treat CANON as a universal music-quality score.

```text
Preserved Goal
      ↓
Invariant Set
      ↓
Musical Constraint Set K
      ↓
Current State x(t) + History H
      ↓
Candidate Generator F
      ↓
Candidate States + Reachable Future Samples
      ↓
CANON Evaluation
      ↓
ΠK / admissible transition
      ↓
CompositionPlan
      ↓
CompositionPlayer
      ↓
M8str0 audio
```

## Implementation status and terminology

M8str0 uses CANON terminology only where it has an explicit implementation.
The following distinction matters:

| Symbol | Implementation status | Musical interpretation |
|---|---|---|
| `K` | Direct data structure | Weighted hard/soft musical constraints derived from the preserved goal, editable invariants, and baseline feasibility boundaries. |
| `H` | Direct compact state | Rolling motif, harmonic-region, transformation, density, tension, register, and rhythmic history. |
| `θ` | Direct phase state | Independent beat, bar, phrase, section, and form phase. |
| `ω` | Direct cadence state | Recurrence rate in cycles/second for every `θ` scale. |
| `Cₓ` | CANON-inspired estimator | Context-weighted cross-plane coherence decomposed into phase, tonal, motif, energy-density, spectral, and structural contributions. |
| `Aₛ` | CANON-inspired estimator | Viable ratio and diversity of six deterministically sampled reachable next states. |
| `Ωᵥ` | CANON-inspired estimator | Remaining margin after energetic, density, spectral, harmonic, and register loading. |
| `Π` | CANON-inspired estimator | Correction burden from active constraint proximity, violations, mismatch, and articulation load. |
| `Γ` | CANON-inspired estimator | Disagreement among musical planes relative to the local trajectory role. Intentional climax mismatch is evaluated against an intensification target rather than treated as universally bad. |
| `L_P` | Educational proxy | View-specific observability loss: what score, MIDI, waveform, spectrum, or CANON-state projections preserve and obscure. |

`Φ` and `Δc*` are intentionally absent. The current renderer does not yet give
them a sufficiently independent computational role, so adding the labels would
imply precision the model does not possess.

## Nested musical state

`MusicalStateSnapshot.planes` is the authoritative state. Convenience scalar
fields remain only for old views and export compatibility.

- **Tonal:** chord, key/mode, harmonic region, tension, tonal stability,
  register, and motif pitch state.
- **Temporal:** beat, bar, phrase, rhythmic activity/density, pulse legibility,
  syncopation, and cadence strength.
- **Energetic:** energy, density, and articulation pressure.
- **Spectral:** brightness, spectral width, and harmonic load.
- **Structural:** motif identity, novelty, section, form position, trajectory
  role, high-level transformation, and concrete transformation operations.

The three public high-level transformations remain `recall`, `develop`, and
`contrast`. Internally they compile to extensible operations such as motif
recall, inversion, fragmentation, augmentation, reharmonization, register
shift, rhythmic displacement, density expansion/contraction, and spectral
opening/closing.

## Canonical state and presentation state

The plan retains immutable half-beat `MusicalStateSnapshot` records. Those are
the auditable CANON/planning history and are not rewritten to make animation
look smoother. The interface derives a separate runtime projection:

```text
canonical xᵢ ───────── xᵢ₊₁
             ↘       ↙
        presentation x̂(t)
```

`presentationStateAtBeat()` linearly interpolates energy, density, spectral
width, register, motif similarity, nested plane values, and normalized CANON
metrics. Chord, section, transformation, motif pitch selection, `H`, hard
constraint status, and invariant status remain discrete and come from the most
recent canonical sample. Phase is calculated directly from the playhead rather
than interpolated.

During playback the React presentation hook adds a 190 ms exponential moving
average to continuous values only. This is deliberately named **visual
damping**: it never enters `CompositionPlan`, candidate evaluation, score
export, MIDI, or audio scheduling.

## Operational invariants and K

The editable invariant text is preserved verbatim. Recognized musical intents
also produce `OperationalInvariant` and `MusicalConstraint` records. Each
active constraint reports its current value, boundary, signed margin,
satisfaction, hard-violation state, and a possible correction.

Constraints may be scoped to the full piece, non-final sections, a climax, or
the final section. A categorical invariant that cannot be represented honestly
as a numeric boundary remains explicitly marked for human listening review; it
is not assigned a fabricated score.

Automatic candidate selection never chooses a hard-invalid candidate when a
viable alternative exists. A user may still deliberately override that choice;
the risk remains visible and downstream state is regenerated deterministically.

## Candidate evaluation and Aₛ

Transformation class is a small trajectory prior, not a metric preset. Each
candidate first creates an actual projected musical state from transformed
motif, progression, register, rhythm, density, energy, and spectral behavior.
Its metrics then depend on:

- the current nested state;
- history `H`;
- preserved goal and local trajectory role;
- active invariant and constraint set `K`;
- musical-plane relationships;
- six deterministic one-step future samples: three transformation classes ×
  two operation variants.

`Aₛ` combines the fraction of sampled futures inside hard `K` with their
state-space diversity. Candidate cards show the sampled future cone (`●` viable,
`×` constrained out) and expose details progressively.

## Cₓ and Γ

`Cₓ` is inspectable rather than opaque:

```text
Cₓ = aggregate(
  phase alignment,
  tonal coherence,
  motif continuity,
  energy-density fit,
  spectral alignment,
  structural fit
)
```

All components are interpreted against the local `intensify`, `develop`, or
`resolve` role. They are not blindly maximized.

`Γ` decomposes energy-density, energy-spectrum, tension-form, motif-novelty,
register-density, and rhythm-role mismatch. Because those contributors are
goal-relative, a climax may validly show higher absolute load and pressure
without being treated like a failed quiet section.

## Phase and cadence hierarchy

Snapshots are stored every half beat, so stored beat phase is not fixed at
zero. Global two-bar phrases are explicit and independent of section
allocation. Live inspection recomputes exact phase at the playhead.

```text
θ_beat     0..1 per beat       ω_beat
θ_bar      0..1 per bar        ω_bar
θ_phrase   0..1 per phrase     ω_phrase
θ_section  0..1 per section    ω_section
θ_form     0..1 per piece      ω_form
```

The transverse diagram renders each phase as a marker moving around a complete
orbit—not as a circular progress bar. The marker coordinates are
`(cos(2πθ), sin(2πθ))`. Connecting the five markers makes relative alignment
visible, and the resultant-vector alignment of those markers is the stored
`C_phase` component of `Cₓ`. Form, section, phrase, bar, and beat boundary ticks
show how the cycles nest. The Whole side projection carries the same hierarchy
over the full time axis.

## Path-dependent expression

Score expression is also deterministic and stateful. A compact correlated
drift persists from event to event and pulls toward targets derived from
energy, `Γ`, phrase phase, articulation pressure, unresolved tension, and
recent `H` trends. It influences velocity, timing, density, brightness, and
melodic gate duration. Discrete rest choices remain keyed and deterministic,
but they no longer share a random stream with expressive motion.

For non-ambient styles, ordinary melodic gates occupy approximately 84–96% of
a motif step. High mismatch inside an intentional intensification role may
shorten a gate; normal phrases no longer default to the detached 74% gate.
Playback remains fully timestamp-scheduled on the AudioContext clock.

## Three visual orientations

- **Side / longitudinal — where have we been?** **Layers** preserves the
  analytical form, harmony, voice-event, musical, CANON, and `K` lanes.
  **Whole** renders one composite musical body whose center, height, thickness,
  intensity, halo, boundary, and deformation encode register, spectral width,
  density, energy, `Aₛ`, `Ωᵥ`, and `Γ`. **Overlay** adds scheduled score events
  to that body.
- **Transverse — where are we now?** The six-axis musical-body radar and nested
  phase orbits are the literal slice indicated by `x̂(t)` on the side body.
  Current state dominates, candidate projections remain subtle, and `Cₓ` is
  expandable below the five compact metric cards.
- **Candidate futures — where can we still go?** Candidate cards show score,
  sampled reachable states, metric changes, invariant effects, constraint
  proximity, corrections, and hard violations through progressive disclosure.

## Theme ownership

Composition data contains no theme, palette, background, or section-color
fields. Sections carry only a theme-independent `visualIndex`. All Composer
semantic colors derive from the active M8str0 CSS theme. Switching songs cannot
reskin the workspace; changing the M8str0 theme updates every song consistently.

## Determinism, runtime, and compatibility

The same specification, seed, and overrides produce the same plan except for
`generatedAt`. Future-cone sampling uses stable keyed hashes. `Math.random()` is
used only by the explicit **New variation** action to create a new seed.

`GraphRuntime` remains the frame-rate numeric-CV evaluator. Structured
composition state never enters `PortBus`. `CompositionPlayer` schedules notes
against `AudioContext.currentTime` and renders through M8str0's master output,
analysis, and capture chain.

New plans use `m8str0.plan.v2`. A saved `m8str0.plan.v1` attachment is
regenerated from its preserved spec and overrides when Composer opens. An
earlier v2 plan without correlated-expression metadata is upgraded the same
way. Patch
versions `1.0` and `1.1`, `.m8patch`, `.m8composition.json`, `.m8score.json`,
MIDI, and real-time WAV capture remain supported.

## Verification

From `current/`:

```bash
npm run test:composer
npm run lint
npm run build
```

The composer suite covers deterministic plans and metrics, candidate
governance, future-space accounting, override propagation, independent phase
and cadence, phase-orbit/C-phase agreement, canonical-versus-presentation
interpolation, discrete-state preservation, correlated expression, melodic
gate bounds, normalized metrics, theme-free song data, patch 1.0 migration,
composition attachment persistence, MIDI structure, and event bounds.

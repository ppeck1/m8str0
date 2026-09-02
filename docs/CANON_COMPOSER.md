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

The transverse diagram exposes the same phase state in two linear projections:

- **Normalized** gives every clock the same visual width, places its current
  `θ` on a 0–100% ruler, and shows the real period and `ω` beside it.
- **Alignment** places form, section, phrase, bar, and beat boundaries on one
  actual-time axis with a shared `NOW` line, making coincident boundaries
  directly visible.

`C_phase` still uses resultant-vector alignment of the five clock phases
internally. That unit-circle calculation is an aggregate, not a requirement
that the interface draw circular instrumentation. The 2D Whole side projection
carries the same hierarchy over the full time axis.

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

## Linked visual orientations

These orientations now live in a separate React Flow **Composer Canvas** as
Projection Nodes. The earlier fixed Split/Transverse/Side page layout has been
removed. Projection Nodes have no ports or visible graph edges: they observe the
shared presentation state and never enter the synthesis/control graph.

- **Longitudinal — where have we been?** **Time Body 3D** preserves time on x,
  register on y, and spectral width/brightness in depth. The view can show the
  composite body or derived melody, pad, bass, and pulse bodies, and supports
  orbit, keyboard rotation, and trajectory seeking. **Side 2D** remains the
  precise analytical projection: Layers preserves form, harmony, voice-event,
  musical, CANON, and `K` lanes; Whole renders the composite body; Overlay adds
  scheduled score events.
- **State terrain — what does K permit?** **State Terrain 3D** draws history
  `H`, the planned continuation, and candidate branches against a deterministic
  energy × spectral-width terrain. Terrain height is a labelled constraint-
  pressure projection using only boundaries observable in that plane. It does
  not replace full candidate admissibility and is intentionally presented as a
  lossy projection of `K`.
- **Transverse — where are we now?** The six-axis musical-body radar, normalized
  or aligned phase lanes, and voice cross-section are the literal slice
  indicated by `x̂(t)`. Current state dominates, candidate projections remain
  subtle, and `Cₓ` is expandable below the five compact metric cards.
- **Candidate futures — where can we still go?** Candidate cards show score,
  sampled reachable states, metric changes, invariant effects, constraint
  proximity, corrections, and hard violations through progressive disclosure.

### Voice projections and orchestration

Voice bodies are derived from existing `ScoreEvent` records and do not enlarge
the canonical musical-state schema. At each canonical sampling beat they derive
actual low/high active MIDI pitch, weighted register center, active-note
occupancy, velocity, spectral center from brightness, onset activity,
articulation, and longitudinal continuity. Horizontal spread is explicitly an
estimate derived from voice family, active pitch span, and brightness variance;
the model does not claim that event brightness is measured spectral width.

The cross-section renders each voice as a footprint. Vertical extent is the
actual active pitch range, horizontal center is brightness/spectral center,
horizontal extent is estimated spread, opacity is velocity, edge solidity is
continuity, and notches are onset activity. Intersections are shaded directly.
The summary is labelled **register + spectral overlap** because that is exactly
what the normalized proxy measures. It is diagnostic view data, not a new `Cₓ`
component.

The saved composition attachment still contains one piece. Comparative timelines
and true poly-composition require a higher-order container above
`CompositionAttachment`; they are an extension point, not a cosmetic view toggle
and are therefore intentionally outside this schema-preserving pass.

## Composer Canvas and layout persistence

`ComposerViewNode` is intentionally distinct from audio/control graph nodes:

```text
CompositionPlan → presentation x̂(t)
                         │
       ┌─────────────────┼──────────────────┐
       ▼                 ▼                  ▼
  Phase view      Voice orchestration   State terrain
       │                 │                  │
       └──────────── observation only ──────┘
```

Every node stores only a view type, position, dimensions, title, local options,
and optional minimized/locked state. `ComposerWorkspaceLayout` uses version
`m8str0.composer-layout.v1`. Built-in Analysis, Orchestration, CANON Terrain,
and Compose layouts can be reset at any time; custom named layouts and the last
active workspace are stored locally in the browser. They are not embedded in
composition exports, so score determinism and patch compatibility are unchanged.

The registry currently exposes transverse body, phase, voice orchestration,
CANON metrics, `Cₓ` decomposition, Time Body 3D, State Terrain 3D, Side 2D,
history `H`, and constraints `K`. Each receives the shared plan, beat,
presentation state, seek callback, measured width/height, responsive density,
and local options. Compact, standard, and detailed densities progressively
reveal axes, labels, onset marks, and secondary evidence as a view is resized.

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
and cadence, clock/C-phase agreement, normalized and actual-time boundary data,
voice-body sampling, orchestration-proxy bounds, deterministic K-terrain
projection, projection-layout schema and cloning, canonical-versus-presentation interpolation, discrete-state
preservation, correlated expression, melodic gate bounds, normalized metrics,
theme-free song data, patch 1.0 migration, composition attachment persistence,
MIDI structure, and event bounds.

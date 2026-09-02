# M8str0

> A modular, browser-native audio-visual instrument built on a node graph.  
> Compose sound, modulation, and generative visuals by wiring nodes together — no plugins, no install, no server.

[![MIT License](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
[![React 19](https://img.shields.io/badge/React-19-61dafb.svg)](https://react.dev)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.8-3178c6.svg)](https://www.typescriptlang.org)
[![Vite 6](https://img.shields.io/badge/Vite-6-646cff.svg)](https://vitejs.dev)

---

## Table of Contents

1. [What is M8str0?](#what-is-m8str0)
2. [Repository Structure](#repository-structure)
3. [Quick Start](#quick-start)
4. [Score And WAV Export](#score-and-wav-export)
5. [Feature Overview](#feature-overview)
6. [Interface Guide](#interface-guide)
7. [Node Registry & Variable Map](#node-registry--variable-map)
   - [Signal Types (Port Kinds)](#signal-types-port-kinds)
   - [Input Nodes](#input-nodes)
   - [Audio Nodes](#audio-nodes)
   - [Control Nodes](#control-nodes)
   - [Visual Output Nodes](#visual-output-nodes)
   - [Vision Nodes](#vision-nodes)
8. [Patch Format](#patch-format)
9. [Sample Patches](#sample-patches)
10. [Architecture](#architecture)
11. [Privacy](#privacy)
12. [Contributing](#contributing)
13. [License](#license)

---

## What is M8str0?

M8str0 is a **node-graph synthesiser, visual performance tool, and constraint-governed composer** that runs entirely in the browser using the Web Audio API and WebGL2. There is no backend, no account, and nothing leaves your machine.

You build instruments by dragging nodes onto a canvas and connecting their ports with cables. A **Sequencer** can drive an **Oscillator**'s pitch; an **LFO** can modulate a **Filter**'s cutoff; a **Face Analyser** can map your smile to a reverb mix. The same CV bus that controls audio simultaneously drives real-time WebGL2 visuals.

```
[Clock] ──→ [Sequencer] ──→ [Oscillator] ──→ [Filter] ──→ [Reverb] ──→ [WaveformOut]
                                                  ↑
                             [LFO] ─────────────→ (in_cutoff)
```

---

## Repository Structure

```
m8str0/
├── current/        ← Active codebase (React 19 · TypeScript · Vite 6)
├── outdated/       ← Archived prototypes and context exports (reference only)
├── LICENSE
└── README.md
```

All development happens inside **`current/`**. The `outdated/` folder is a historical archive; see [`outdated/README.md`](outdated/README.md) for details on its contents.

---

## Quick Start

```bash
# Clone
git clone https://github.com/ppeck1/m8str0.git
cd m8str0/current

# Install
npm install

# Develop (http://localhost:5173)
npm run dev

# Production build
npm run build
```

**Requirements:** Node 18+, a modern browser with WebGL2 and Web Audio API (Chrome 110+, Firefox 115+, Safari 16.4+).

---

## Score And WAV Export

M8str0 includes a general export lane for agent-assisted music authoring. Use
`Score` to export a deterministic `.m8score.json` audit file plus a standard
`.mid` file from direct `Sequencer.out_value -> Oscillator.in_freq` voices.
Use `Record WAV` to capture a loop-locked stereo master from the transport
grid, and use `Export` separately to preserve the source `.m8patch`.

The bundled `Coheronia Adaptive Suite` remains a sample patch and example
target contract, but M8str0 is not a Coheronia runtime dependency. See
[`EXPORTS.md`](EXPORTS.md) for the current score, MIDI, and WAV capture
contract.

---

## Feature Overview

| Area | What you get |
|---|---|
| **Node Graph** | Drag-and-drop canvas (React Flow), 25+ node types across 5 categories |
| **Audio Engine** | Web Audio API graph rebuilt on topology change; CV→AudioParam bridging at 60 fps |
| **Step Sequencer** | Interactive step grid with inline mini-piano, live step indicator, 4 playback modes |
| **CANON Composer** | Seeded, path-dependent composition planner with explicit history `H`, operational invariants, musical constraint set `K`, and inspectable candidate governance |
| **Composer Canvas** | Persistent draggable/resizable projection nodes for phase, orchestration, CANON metrics, 2D/3D body, terrain, history, and constraints |
| **Transport** | Play/Stop, BPM, loop length, loop-locked master WAV capture |
| **Modulation** | LFO, Clock, Slew/EMA, Math, Quantize nodes all live-connect to any compatible port |
| **CV Bus** | `PortBus` map cleared and re-evaluated every frame; zero-latency modulation |
| **Visuals** | Four independent WebGL2 panels: Expression, Waveform, Kaleidoscope, Composite |
| **Expression** | Curl-noise Gaussian advection field — audio-reactive, fully CV-modulated |
| **Waveform** | Multi-source oscilloscope — up to 3 signals overlaid in separate colours |
| **Kaleidoscope** | Curl-noise mirrored into a kaleidoscope; can use live webcam as source |
| **Composite** | Particle-based circular waveform (64 independent glowing dots, ping-pong trails) |
| **Vision** | Webcam capture + MediaPipe face tracking → 5 biometric CV outputs |
| **Themes** | Per-patch HSL colour palette applied to every CSS variable live |
| **Persistence** | IndexedDB autosave, branch snapshots, JSON export/import |
| **Samples** | 5 built-in sample patches including the Coheronia Adaptive Suite |
| **Song Library** | 4 generated examples: Glass Harbor, Ember Circuit, Quiet Orbit, and Violet Nocturne |
| **Perform Mode** | Minimal UI — dock panels fill the screen, graph hidden, ESC to return |

---

## Interface Guide

### Modes

Switch between modes via the toolbar or by pressing **ESC** (exits Perform → Graph):

| Mode | Description |
|---|---|
| **⬡ Graph** | Full editor — palette, node canvas, output panels, event/branch history |
| **⌁ Composer** | Define a goal and invariants, generate a seeded score, compare candidate futures, and inspect both CANON orientations |
| **▦ Dock** | Canvas dimmed in background, output panels in focus for arrangement |
| **◉ Perform** | Palette and graph hidden; output panels expand to fill all available space |

### Graph Canvas

- **Drag** a node from the left palette onto the canvas to add it.
- **Connect** ports by clicking and dragging from an output port to an input port. Incompatible port types are rejected silently; cycles are also rejected.
- **Delete** a node or edge by selecting it and pressing `Delete`.
- **Snap** is on by default (10 × 10 grid).
- The **MiniMap** (bottom-right of canvas) shows a zoomed-out overview; node colours match their category.

### CANON Composer

- Choose a song from the composer library or edit its title, tonic, mode, character, tempo, length, seed, preserved goal, and invariant set.
- **Generate changes** produces the same score whenever the same specification and seed are used.
- The immutable plan keeps half-beat CANON snapshots. A separate presentation state `x̂(t)` interpolates continuous dimensions between them and applies 190 ms of display-only damping during playback; discrete musical identity and constraint status never blend.
- The **Composer Canvas** replaces the old Split/Transverse/Side switch with independent **Projection Nodes**. Add, move, resize, lock, minimize, or remove views; choose an Analysis, Orchestration, CANON Terrain, or Compose layout; and save named workspaces locally. The last layout reopens automatically.
- Available projections include the transverse musical body, normalized/aligned phase, voice orchestration, CANON metrics, `Cₓ` decomposition, orbitable Time Body 3D, State Terrain 3D, Side 2D, history `H`, and constraint set `K`. All read the same `x̂(t)` and none participate in PortBus or audio execution.
- Voice bodies are score projections, not extra CANON state. Their footprints use actual active pitch bounds vertically, brightness as spectral center, an explicitly estimated spectral spread horizontally, velocity for opacity, continuity for edge solidity, and onset marks. Intersection shading and the readout are specifically labeled **register + spectral overlap**.
- Candidate cards explain three possible section transitions and six deterministically sampled next states. Choosing another future regenerates the downstream trajectory and records the override in the patch.
- Editable invariants compile into traceable hard/soft musical constraints when a grounded measurement exists. Structural invariants remain explicitly human-reviewed instead of receiving a fabricated score.
- `Cₓ` expands into phase, tonal, motif, energy-density, spectral, and structural components. `Aₛ` comes from the viable ratio and diversity of sampled reachable states rather than a transformation preset.
- History `H` tracks recent motif recurrence, harmonic regions, transformations, density/tension motion, unresolved tension, register use, and rhythmic persistence.
- Score expression uses deterministic correlated drift rather than independent velocity/density jitter. Velocity, timing, brightness, and articulation evolve from prior expression plus energy, `Γ`, phrase phase, and `H`; normal melodic gates now sustain roughly 84–96% of a step depending on deliberate urgency.
- Multiscale `θ` phase and `ω` cadence are independent across beat, bar, phrase, section, and form.
- Song plans carry no UI colors or theme data. Switching songs cannot reskin Composer; all semantic colors inherit the active M8str0 theme.
- Composer playback uses timestamped Web Audio voices with per-note attack, decay, sustain, and release envelopes rather than animation-frame note timing.
- **Plan + MIDI** downloads the complete governed plan as `.m8composition.json` and its melody, bass, pad, and pulse voices as a standard multi-track `.mid` file.
- **Capture WAV** plays from the beginning and records the scheduled master output in real time, including a short release tail.

`K`, `H`, `θ`, and `ω` have explicit state representations. `Cₓ`, `Aₛ`, `Ωᵥ`, `Π`, and `Γ` are documented CANON-inspired musical estimators—not claims of mathematically canonical CANON variables or objective music quality. `L_P` is shown only as an educational view-observability proxy. See [`docs/CANON_COMPOSER.md`](docs/CANON_COMPOSER.md) for the exact interpretation and architecture.

### Output Panels

The **Outputs** dock on the right has four panels in a resizable 2 × 2 grid:

- **⊞ Maximize** a panel to fill the entire dock area.
- **✕ Hide** a panel to remove it from the layout.
- **+ Label** buttons in the dock header re-add hidden panels.
- **Drag the left edge** of the dock to resize its width.
- In **Perform mode** the dock expands to fill the whole screen.

### Transport Bar

| Control | Description |
|---|---|
| Play | Starts the AudioContext and global clock |
| Stop | Stops transport; resets sequencer positions |
| BPM field | Master tempo; affects Clock nodes and Sequencer rate |
| Loop field | Sets loop length in beats |
| Bars / Tail | Sets master WAV capture length and optional tail |
| Record WAV | Records the master output from beat 0 or the next bar boundary and downloads a stereo WAV |

### Toolbar

| Button | Description |
|---|---|
| **New** | Clears the patch (confirms if unsaved changes exist) |
| **Save Branch** | Prompts for a label, saves a named snapshot to IndexedDB |
| **Export** | Downloads the current patch as a `.m8patch` JSON file |
| **Score** | Downloads M8str0 score audit JSON plus standard MIDI |
| **Import** | Opens a file picker to load a `.m8patch` file |
| **♪ Samples ▾** | Dropdown of built-in example patches |
| **Theme** | Opens the palette editor — adjust accent colours live |
| **⚠ PANIC** | Immediately mutes audio and resets the governor |

---

## Node Registry & Variable Map

Every node has a **type** (its unique string identifier), a set of **params** (editable in the node header), and a set of typed **ports** (connections to other nodes).

### Signal Types (Port Kinds)

| Kind | Symbol | Description |
|---|---|---|
| `control.scalar` | `—` | Continuous float, evaluated every frame by `GraphRuntime` |
| `control.event` | `▸` | Discrete trigger (gate/beat pulse) |
| `audio.signal` | `~` | Full-rate Web Audio node connection |
| `audio.param` | `⟳` | Web Audio `AudioParam` — supports CV modulation via `setCVParam` |
| `gl.texture` | `◈` | WebGL texture reference between visual nodes |
| `video.frame` | `▣` | Live `HTMLVideoElement` reference from webcam |

Connections are only accepted between **compatible** kinds (validated by `portValidator.ts`). Mismatches are rejected with a console warning; no error is shown in the UI.

---

### Input Nodes

These are **source** nodes — they produce signals but consume none.

---

#### `Constant`
> Outputs a fixed scalar value.

| Variable | Type | Default | Range | Description |
|---|---|---|---|---|
| `value` | number | `0.5` | 0 – 1 | The constant output value |

| Port | Direction | Kind | Description |
|---|---|---|---|
| `out_value` | Output | `control.scalar` | Fixed value every frame |

---

#### `Clock`
> Generates phase and tempo signals synced to the transport BPM.

| Variable | Type | Default | Range | Description |
|---|---|---|---|---|
| `bpm` | number | `96` | 20 – 300 BPM | Tempo (overrides transport BPM when wired) |
| `running` | boolean | `true` | — | Whether the clock advances |

| Port | Direction | Kind | Description |
|---|---|---|---|
| `out_phase` | Output | `control.scalar` | Continuous 0→1 sawtooth phase per beat |
| `out_beat` | Output | `control.event` | Fires once per beat |
| `out_bar` | Output | `control.event` | Fires once per bar (4 beats) |

---

#### `LFO`
> Low-frequency oscillator for continuous modulation.

| Variable | Type | Default | Range | Description |
|---|---|---|---|---|
| `frequency` | number | `1` | 0.01 – 20 Hz | Oscillation rate |
| `shape` | enum | `sine` | sine / triangle / square / saw | Waveform shape |
| `phase` | number | `0` | 0 – 1 | Starting phase offset |
| `amplitude` | number | `1` | 0 – 2 | Peak-to-peak amplitude |
| `offset` | number | `0` | −1 – 1 | DC offset added to output |

| Port | Direction | Kind | Description |
|---|---|---|---|
| `in_reset` | Input | `control.event` | Resets phase to 0 |
| `out_value` | Output | `control.scalar` | LFO value (−1 to +1 scaled by amplitude + offset) |

---

#### `MicIn`
> Captures live microphone audio (prompts for permission on first use).

| Variable | Type | Default | Range | Description |
|---|---|---|---|---|
| `gain` | number | `1.0` | 0 – 4 | Input gain multiplier |

| Port | Direction | Kind | Description |
|---|---|---|---|
| `out_signal` | Output | `audio.signal` | Live microphone audio |

---

#### `WebcamIn`
> Captures video from a webcam device. Required for Kaleidoscope webcam mode and FaceAnalyser.

| Variable | Type | Default | Range | Description |
|---|---|---|---|---|
| `deviceId` | string | `default` | — | MediaDevices device ID |
| `width` | number | `640` | 320 – 1920 | Capture width |
| `height` | number | `480` | 240 – 1080 | Capture height |
| `facingMode` | enum | `user` | user / environment | Front or rear camera |

| Port | Direction | Kind | Description |
|---|---|---|---|
| `out_video` | Output | `video.frame` | Live `HTMLVideoElement` |

---

### Audio Nodes

Audio nodes operate at the Web Audio API sample rate (44 100 Hz). `audio.signal` connections build the Web Audio graph; `audio.param` inputs accept both static values and live CV modulation.

---

#### `Oscillator`
> Tone generator. Set `frequency` to `0.001` to let a Sequencer's Hz values become the absolute pitch.

| Variable | Type | Default | Range | Description |
|---|---|---|---|---|
| `frequency` | number | `440` | 20 – 8 000 Hz | Base pitch |
| `shape` | enum | `sine` | sine / square / sawtooth / triangle | Waveform |
| `detune` | number | `0` | −1 200 – +1 200 cents | Fine tuning |

| Port | Direction | Kind | Description |
|---|---|---|---|
| `in_freq` | Input | `audio.param` | Frequency CV (Hz). Use with Sequencer `out_value` |
| `in_detune` | Input | `audio.param` | Detune CV (cents) |
| `out_signal` | Output | `audio.signal` | Audio output |

---

#### `Gain`
> Voltage-controlled amplifier (VCA).

| Variable | Type | Default | Range | Description |
|---|---|---|---|---|
| `gain` | number | `0.5` | 0 – 2 | Amplitude multiplier |

| Port | Direction | Kind | Description |
|---|---|---|---|
| `in_signal` | Input | `audio.signal` | Audio input |
| `in_gain` | Input | `audio.param` | Gain CV |
| `out_signal` | Output | `audio.signal` | Scaled audio |

---

#### `Filter`
> Biquad filter for tonal shaping.

| Variable | Type | Default | Range | Description |
|---|---|---|---|---|
| `filterType` | enum | `lowpass` | lowpass / highpass / bandpass / notch / allpass | Filter mode |
| `frequency` | number | `1 000` | 20 – 20 000 Hz | Cutoff frequency |
| `Q` | number | `1` | 0.001 – 100 | Resonance / bandwidth |

| Port | Direction | Kind | Description |
|---|---|---|---|
| `in_signal` | Input | `audio.signal` | Audio input |
| `in_cutoff` | Input | `audio.param` | Cutoff CV (Hz) — LFO-modulatable |
| `in_q` | Input | `audio.param` | Q CV |
| `out_signal` | Output | `audio.signal` | Filtered audio |

---

#### `Reverb`
> Convolution reverb using a programmatically generated impulse response.

| Variable | Type | Default | Range | Description |
|---|---|---|---|---|
| `roomSize` | number | `0.5` | 0.01 – 1 | Controls IR density |
| `decay` | number | `2.0` | 0.1 – 10 s | Reverb tail length |
| `mix` | number | `0.3` | 0 – 1 | Dry/wet balance |
| `preDelay` | number | `0` | 0 – 200 ms | Delay before wet signal |

| Port | Direction | Kind | Description |
|---|---|---|---|
| `in_signal` | Input | `audio.signal` | Dry input |
| `in_mix` | Input | `audio.param` | Wet mix CV |
| `out_signal` | Output | `audio.signal` | Wet + dry output |

---

#### `Delay`
> Feedback delay line.

| Variable | Type | Default | Range | Description |
|---|---|---|---|---|
| `time` | number | `0.25` | 0.001 – 2 s | Delay time |
| `feedback` | number | `0.3` | 0 – 0.99 | Feedback amount |
| `mix` | number | `0.3` | 0 – 1 | Dry/wet balance |

| Port | Direction | Kind | Description |
|---|---|---|---|
| `in_signal` | Input | `audio.signal` | Input |
| `in_time` | Input | `audio.param` | Time CV |
| `in_feedback` | Input | `audio.param` | Feedback CV |
| `out_signal` | Output | `audio.signal` | Output |

---

### Control Nodes

Control nodes operate at the visual frame rate (~60 fps) inside `GraphRuntime`. They produce and transform `control.scalar` values on the **PortBus**.

---

#### `Sequencer`
> Step sequencer. Each step stores a CV value (typically Hz for pitch). The interactive node UI shows a piano-roll grid and inline mini keyboard.

| Variable | Type | Default | Range | Description |
|---|---|---|---|---|
| `steps` | number | `8` | 1 – 32 | Total number of programmable steps |
| `length` | number | `8` | 1 – 32 | Active step count (loop length ≤ steps) |
| `rate` | number | `2` | 0.25 – 16 /beat | Steps advanced per beat |
| `mode` | enum | `forward` | forward / reverse / pingpong / random | Playback direction |
| `step_0` … `step_31` | number | varies | any Hz | Per-step CV value (set via the step grid UI) |

| Port | Direction | Kind | Description |
|---|---|---|---|
| `in_clock` | Input | `control.event` | External clock advance (optional) |
| `in_reset` | Input | `control.event` | Resets to step 0 |
| `out_value` | Output | `control.scalar` | Current step's CV (Hz when wired to `in_freq`) |
| `out_gate` | Output | `control.event` | High (1) while step is active |
| `out_step` | Output | `control.scalar` | Current step index (0-based) |

**Step UI controls:**
- Click a step cell to open it; click the mini piano or use **←/→** semitone nudge buttons to set pitch.
- **Rest** toggle silences a step (outputs 0 Hz / gate low).
- **Octave navigator** scrolls the keyboard view.
- Live step playhead animates at the current transport BPM.

---

#### `Math`
> Applies a mathematical operation to one or two scalar CV values.

| Variable | Type | Default | Range | Description |
|---|---|---|---|---|
| `operation` | enum | `multiply` | add / subtract / multiply / divide / min / max / pow / abs / clamp | Operation to perform |
| `operandB` | number | `1.0` | −10 – 10 | Second operand (used if `in_b` is not connected) |

| Port | Direction | Kind | Description |
|---|---|---|---|
| `in_a` | Input | `control.scalar` | Operand A |
| `in_b` | Input | `control.scalar` *(optional)* | Operand B (falls back to `operandB` param) |
| `out_result` | Output | `control.scalar` | Result of the operation |

---

#### `Slew` / EMA
> Smooths rapid CV changes using an exponential moving average. Prevents audio-rate "stairstepping" when a stepped CV (e.g. Sequencer) drives an AudioParam.

| Variable | Type | Default | Range | Description |
|---|---|---|---|---|
| `timeMs` | number | `100` | 1 – 5 000 ms | Slew time constant (τ) |

| Port | Direction | Kind | Description |
|---|---|---|---|
| `in_value` | Input | `control.scalar` | Raw CV input |
| `out_value` | Output | `control.scalar` | Smoothed CV output |

---

#### `Quantize`
> Snaps a continuous CV pitch value to the nearest note in a musical scale.

| Variable | Type | Default | Range | Description |
|---|---|---|---|---|
| `scale` | enum | `chromatic` | chromatic / major / minor / pentatonic / dorian / phrygian | Target scale |
| `root` | number | `0` | 0 – 11 (0=C, 1=C#…) | Root note |
| `octaves` | number | `2` | 1 – 5 | Range in octaves |

| Port | Direction | Kind | Description |
|---|---|---|---|
| `in_pitch` | Input | `control.scalar` | Raw pitch CV |
| `out_pitch` | Output | `control.scalar` | Scale-quantized pitch |
| `out_freq` | Output | `audio.param` | Equivalent frequency in Hz |

---

### Visual Output Nodes

Visual nodes do not produce audio. They receive CV signals and configure what the WebGL2 output panels render. All panels run independently at ~60 fps regardless of whether their corresponding node exists in the patch.

---

#### `ExpressionOut`
> Drives the **Expression** panel — a curl-noise Gaussian advection field. The field self-animates; audio energy injects luminance bursts that drift with the flow.

| Variable | Type | Default | Range | Description |
|---|---|---|---|---|
| `resolution` | enum | `medium` | low / medium / high | Render resolution |
| `speed` | number | `0.5` | 0 – 1 | Flow animation speed |
| `complexity` | number | `0.5` | 0 – 1 | Noise spatial scale (density) |
| `decay` | number | `0.97` | 0.8 – 0.999 | Trail persistence (higher = longer trails) |

| Port | Direction | Kind | Description |
|---|---|---|---|
| `in_energy` | Input | `control.scalar` | Energy injection (maps to audio RMS by default) |
| `in_speed` | Input | `control.scalar` | Animation speed CV |
| `in_color` | Input | `control.scalar` | Hue base (0–1 = full hue wheel) |
| `in_density` | Input | `control.scalar` | Noise scale CV |
| `in_coherence` | Input | `control.scalar` | Smoothness vs. chaos |

---

#### `WaveformOut`
> Drives the **Waveform** panel — a WebGL oscilloscope. Accepts up to **3 audio sources**, each rendered as a separate coloured waveform overlaid on the same canvas.

| Variable | Type | Default | Description |
|---|---|---|---|
| `lineWidth` | number | `2` px | Waveform stroke width |
| `gain` | number | `1` | Display amplitude scale |
| `fftSize` | enum | `2048` | 512 / 1024 / 2048 / 4096 — waveform resolution |
| `smoothing` | number | `0.8` | 0 – 0.99 — AnalyserNode time-domain smoothing |
| `color_1` | string | `#7c5cbf` | Source 1 colour (CSS hex) |
| `color_2` | string | `#f59e0b` | Source 2 colour (CSS hex) |
| `color_3` | string | `#22c55e` | Source 3 colour (CSS hex) |

| Port | Direction | Kind | Description |
|---|---|---|---|
| `in_signal` | Input | `audio.signal` | Primary waveform source |
| `in_signal_2` | Input | `audio.signal` *(optional)* | Second source (shown in `color_2`) |
| `in_signal_3` | Input | `audio.signal` *(optional)* | Third source (shown in `color_3`) |

---

#### `KaleidoscopeOut`
> Drives the **Kaleidoscope** panel — the internal curl-noise field mirrored through a slice-count kaleidoscope. Optionally uses a live webcam as the mirror source.

| Variable | Type | Default | Range | Description |
|---|---|---|---|---|
| `slices` | number | `6` | 2 – 32 | Number of mirror segments |
| `rotation` | number | `0` | 0 – 360° | Starting rotation of the mirror |
| `zoom` | number | `1.0` | 0.1 – 4 | Zoom into the source field |
| `energy` | number | `0.4` | 0 – 1 | Energy driving the source curl-noise field |
| `speed` | number | `0.5` | 0 – 1 | Source field animation speed |
| `color` | number | `0.65` | 0 – 1 | Source field hue |
| `density` | number | `0.5` | 0 – 1 | Source field noise density |
| `coherence` | number | `0.7` | 0 – 1 | Source field smoothness |
| `decay` | number | `0.97` | 0.8 – 0.999 | Source field trail persistence |
| `webcamBlend` | number | `0` | 0 – 1 | 0 = pure field, 1 = pure webcam |

| Port | Direction | Kind | Description |
|---|---|---|---|
| `in_slices` | Input | `control.scalar` | Slice count CV |
| `in_rotation` | Input | `control.scalar` | Rotation CV |
| `in_zoom` | Input | `control.scalar` | Zoom CV |
| `in_energy` | Input | `control.scalar` | Source field energy CV |
| `in_speed` | Input | `control.scalar` | Source field speed CV |
| `in_color` | Input | `control.scalar` | Source field hue CV |
| `in_webcam_blend` | Input | `control.scalar` *(optional)* | Webcam mix CV |

> **Webcam mode:** Add a `WebcamIn` node to the patch. The Kaleidoscope automatically picks up the live video and blends it according to `webcamBlend`.

---

#### `CompositeOut`
> Drives the **Composite** panel — a **particle-based circular waveform oscilloscope**. 64 discrete glowing particles are arranged in a ring; each particle's radial position is driven by its waveform sample. Ping-pong FBO trails give organic motion. Optional webcam screen-blend overlay.

| Variable | Type | Default | Range | Description |
|---|---|---|---|---|
| `energy` | number | `0.5` | 0 – 1 | Particle radial displacement scale |
| `color` | number | `0.3` | 0 – 1 | Hue base |
| `decay` | number | `0.88` | 0.5 – 0.999 | Trail persistence (lower = shorter tails) |
| `particleSize` | number | `0.5` | 0 – 1 | Glow dot radius scale |
| `webcamBlend` | number | `0` | 0 – 1 | Webcam screen-blend overlay amount |

| Port | Direction | Kind | Description |
|---|---|---|---|
| `in_energy` | Input | `control.scalar` *(optional)* | Energy CV |
| `in_color` | Input | `control.scalar` *(optional)* | Hue CV |
| `in_decay` | Input | `control.scalar` *(optional)* | Decay CV |
| `in_webcam_blend` | Input | `control.scalar` *(optional)* | Webcam mix CV |

> The particle source is always the primary `WaveformOut` analyser (or the master analyser if none exists).

---

### Vision Nodes

Vision nodes use the browser's `getUserMedia` API and optionally load the **MediaPipe Tasks Vision** WASM bundle. All processing happens **locally in the browser** — see [Privacy](#privacy).

---

#### `FaceAnalyser`
> Runs MediaPipe FaceLandmarker on the webcam feed and outputs 5 biometric CV scalars. The WASM bundle (~137 kB gzipped) is only fetched when this node is first instantiated.

| Variable | Type | Default | Range | Description |
|---|---|---|---|---|
| `sensitivity` | number | `1.0` | 0.1 – 3× | Multiplies all outputs |
| `smoothing` | number | `0.15` | 0.01 – 0.99 | EMA alpha for temporal smoothing |

| Port | Direction | Kind | Description |
|---|---|---|---|
| `in_frame` | Input | `video.frame` | Webcam video (from `WebcamIn`) |
| `out_smile` | Output | `control.scalar` | 0–1: smile intensity (mouthSmileLeft blend shape) |
| `out_brow` | Output | `control.scalar` | 0–1: brow raise (browInnerUp blend shape) |
| `out_gaze_x` | Output | `control.scalar` | 0–1: horizontal gaze direction |
| `out_gaze_y` | Output | `control.scalar` | 0–1: vertical gaze direction |
| `out_proximity` | Output | `control.scalar` | 0–1: face size relative to frame (distance proxy) |

---

## Patch Format

Patches are saved as `.m8patch` files (renamed JSON). The schema is defined in `src/types/patch.ts`.

```jsonc
{
  "id": "uuid-v4",
  "name": "My Patch",
  "version": "1.1",
  "transport": { "bpm": 120, "loopBeats": 32, "timeSignature": [4, 4] },
  "nodes": {
    "<nodeId>": {
      "id": "<nodeId>",
      "type": "Oscillator",           // matches NodeDefinition.type
      "params": { "frequency": 440, "shape": "sine", "detune": 0 },
      "ui": { "x": 200, "y": 150, "collapsed": false, "w": 160 }
    }
  },
  "edges": [
    {
      "id": "uuid-v4",
      "from": { "nodeId": "<srcId>", "portId": "out_value" },
      "to":   { "nodeId": "<dstId>", "portId": "in_freq"   },
      "enabled": true,
      "gain": 1.0,
      "polarity": 1,
      "slewMs": 100,
      "tags": []
    }
  ],
  "theme": { /* HSL palette key–value pairs */ },
  "palettes": { /* per-panel colour overrides */ },
  "composition": { /* optional m8str0.composition.v1 spec + generated plan */ }
}
```

Version `1.0` patches are migrated in memory to the additive `1.1` shape when loaded. Node parameter records remain open so archived and custom nodes are not discarded by migration.

---

## Sample Patches

| File | BPM | Description |
|---|---|---|
| `coheronia-adaptive-suite.m8patch` | 72 | Example 16-bar, 4/4, D Dorian-compatible foundation, hearth, and motion voices for score JSON/MIDI export. |
| `clair-de-lune.m8patch` | 54 | Debussy-inspired melody in D♭ major. Sine oscillator through hall reverb. Blue palette. |
| `aurora.m8patch` | 72 | Slow C pentatonic arpeggios. Triangle oscillator through pad reverb. Green palette. |
| `clockwork.m8patch` | 132 | Fast A minor sequence. Sawtooth through delay and filter. Amber palette. |
| `drift.m8patch` | 45 | Two-voice F# pentatonic drone. Long reverb tails. Violet palette. |

Load them from **♪ Samples ▾** in the toolbar, or by importing the files from `public/`.

Composer songs are separate from graph patches. Open **⌁ Composer** and use its **Song library** to audition Glass Harbor, Ember Circuit, Quiet Orbit, or Violet Nocturne.

---

## Architecture

```
src/
├── App.tsx                    Root layout (Toolbar | Graph/Composer/Dock/Perform)
├── main.tsx                   React entry point
│
├── types/                     Shared TypeScript interfaces
│   ├── patch.ts               PatchJSON, NodeInstance, Edge, ParamValue
│   ├── nodes.ts               NodeDefinition, PortDef, ParamDef
│   ├── engine.ts              EngineState (RMS, Governor, webcam/face state)
│   ├── transport.ts           TransportState
│   ├── composition.ts         Musical state, CANON decisions, score events, saved plan
│   └── events.ts              EventEntry, BranchSnapshot
│
├── composition/
│   ├── composer.ts            Seeded candidate generator, CANON assessment, score compiler
│   ├── constraintModel.ts     Operational invariants, musical constraint set K, projection observability
│   ├── examples.ts            Built-in song specifications
│   └── CompositionPlayer.ts   Timestamped polyphonic Web Audio scheduler
│
├── nodes/                     Node definitions (data-only, no runtime)
│   ├── registry.ts            allNodes array + NODE_CATEGORIES map
│   ├── input/                 Clock, LFO, Constant, MicIn, WebcamIn
│   ├── audio/                 Oscillator, Gain, Filter, Reverb, Delay, Envelope, PhysicsLayer
│   ├── control/               Math, Slew, Quantize, Sequencer
│   ├── visual/                ExpressionOut, WaveformOut, KaleidoscopeOut, CompositeOut, ColorField
│   ├── vision/                FaceAnalyser
│   └── meta/                  (reserved for macro/group nodes)
│
├── store/                     Zustand stores
│   ├── patch.store.ts         Source of truth for PatchJSON + dirty flag
│   ├── engine.store.ts        RMS, Governor state, webcam/face state
│   ├── transport.store.ts     Play/Stop/BPM/loop
│   └── events.store.ts        Event log + branch history
│
├── engine/
│   ├── audio/
│   │   ├── AudioEngine.ts     AudioContext lifecycle, graph rebuild, CV→AudioParam bridge
│   │   ├── AudioNodeFactory.ts  Creates Web Audio nodes from NodeInstance
│   │   ├── Governor.ts        Feedback amplitude limiter with polarity-flip recovery
│   │   └── reverbIR.ts        Programmatic impulse response generator
│   │
│   ├── runtime/
│   │   ├── GraphRuntime.ts    Topological sort + per-frame CV evaluation
│   │   ├── PortBus.ts         Frame-cleared Map: `nodeId:portId` → float
│   │   └── EdgeEvaluator.ts   Applies gain/polarity/slew to CV edges
│   │
│   └── visual/
│       ├── VisualEngine.ts    RAF loop, syncs CV→renderers, manages vision lifecycle
│       ├── ShaderManager.ts   WebGL2 shader compile/link helpers, FBO utilities
│       └── renderers/
│           ├── ExpressionRenderer.ts   Curl-noise Gaussian field (ping-pong FBO)
│           ├── WaveformRenderer.ts     Multi-source oscilloscope (up to 3 tracks)
│           ├── KaleidoscopeRenderer.ts Curl-noise + kaleidoscope mirror + webcam
│           └── CompositeRenderer.ts    Particle waveform oscilloscope (ping-pong FBO)
│
├── components/
│   ├── toolbar/               Toolbar, ThemeControl
│   ├── composer/              Composer workspace + transverse and side CANON views
│   ├── transport/             TransportBar
│   ├── graph/
│   │   ├── PatchEditor.tsx    ReactFlow canvas, drag-drop, edge validation
│   │   ├── NodePalette.tsx    Categorised node palette (drag to add)
│   │   ├── nodes/
│   │   │   ├── BaseNode.tsx   Generic node renderer (params + ports)
│   │   │   └── SequencerNode.tsx  Custom sequencer UI (step grid + mini piano)
│   │   └── edges/
│   │       ├── ControlEdge.tsx
│   │       └── AudioEdge.tsx
│   ├── dock/
│   │   ├── DockPane.tsx       Resizable panel grid with maximize/hide controls
│   │   └── outputs/           ExpressionPanel, WaveformPanel, KaleidoscopePanel, CompositePanel
│   └── history/               EventLog, BranchHistory
│
├── persistence/
│   ├── db.ts                  Dexie/IndexedDB schema
│   ├── autosave.ts            Debounced autosave on patch change
│   ├── history.ts             Branch snapshot save/load
│   ├── patchSchema.ts         Patch envelope validation + 1.0 → 1.1 migration
│   └── patchIO.ts             JSON export (download) and import (file picker)
│
├── transport/
│   ├── LoopClock.ts           AudioContext-based loop clock with sub-beat precision
│   └── SegmentManager.ts      Manages loop segments and playhead position
│
└── utils/
    ├── noteUtils.ts           MIDI ↔ Hz ↔ note name conversions
    ├── colorUtils.ts          HSL theme application to CSS variables
    ├── portValidator.ts       Port-kind compatibility rules
    ├── graphTraversal.ts      Cycle detection (DFS) for edge validation
    └── timeUtils.ts           BPM and timing helpers
```

### Data Flow

```
Transport Play
     │
     ▼
AudioContext.start()
     │
     ├─→ AudioEngine.syncPatch()  ←── patch.store (Zustand)
     │       │ rebuildGraph()         (topology hash diff)
     │       │ wireEdges()
     │       └─→ [Web Audio nodes running at 44 100 Hz]
     │
     └─→ VisualEngine RAF loop (60 fps)
             │
             ├─ portBus.clear()
             ├─ GraphRuntime.evaluateGraph()   ← topological sort, evaluates:
             │     Clock, LFO, Constant        →  writes scalars to PortBus
             │     Sequencer                   →  reads BPM+time, writes Hz
             │     Math, Slew, Quantize        →  transforms CV values
             │     FaceAnalyser                →  reads faceAnalyser.outputs
             │
             ├─ VisualEngine.syncCVToAudio()   ← reads PortBus
             │     audioEngine.setCVParam()     → setTargetAtTime() on AudioParams
             │
             └─ Renderer.render()              ← reads PortBus for visual params
                   ExpressionRenderer          → curl-noise WebGL2 shader
                   WaveformRenderer            → multi-track oscilloscope
                   KaleidoscopeRenderer        → curl-noise + mirror + webcam
                   CompositeRenderer           → particle waveform ring
```

---

## Privacy

- **No data leaves the browser.** There is no backend, no analytics, and no network requests except loading `@mediapipe/tasks-vision` from a CDN the first time a `FaceAnalyser` node is placed on the canvas.
- **Webcam and microphone** are only acquired when a `WebcamIn` or `MicIn` node exists in the patch. Removing the node releases the stream.
- **Biometric data** (face landmark outputs) is computed locally via WASM and never serialised into the patch file.
- Patches are stored in **IndexedDB** in your browser only. Export them as `.m8patch` JSON files to move them between machines.

---

## Contributing

PRs and issues are welcome. Before opening a PR:

```bash
npm run build   # must pass with 0 errors
npm run lint    # eslint
```

The codebase follows these conventions:
- All node behaviour lives in `src/nodes/` (data only — no runtime side effects).
- All runtime evaluation lives in `src/engine/runtime/GraphRuntime.ts`.
- All Web Audio graph building lives in `src/engine/audio/AudioNodeFactory.ts`.
- Visual panel rendering is self-contained inside each `*Renderer.ts` class.
- Zustand stores are the **sole** source of truth for UI state. Engines read from stores, not the other way around (except for the `onGovernorChange` / `onRMSUpdate` callbacks).

---

## License

[MIT](LICENSE) — Copyright © 2026 M8str0 Contributors

HANDOFF TO CLAUSE: True Node Instrument + GridStack Dock (WebGL-first) + 5 Outputs + Polarity Flip Safety
0) Goal

Build a true node-based instrument in HTML where:

Node Graph is the patch editor (structure + routing + params).

GridStack Dock is the monitor/output surface (resizable panels).

Nodes can be pinned into the dock as live previews/monitors.

Visual pipeline is WebGL-first (fast compositing + shaders).

Outputs supported (modular, all share the same state):

Expression Output

Webcam Output (raw truth)

Composite Output (webcam + expression blend)

Kaleidoscope Output (post-process of composite)

Waveform Output (audio oscilloscope), plus optional overlay on Expression/Composite

Also: add governance for partial feedback loops: when destabilization occurs, flip polarity locally on the offending edge(s), not globally.

1) UX / Layout Contract
Two primary panes (default)

Graph Pane (node editor): pan/zoom, drag nodes, connect ports.

Dock Pane (GridStack): panels for outputs/monitors.

Optional overlay mode (later / gated)

Dock can float above graph, but only if we add an explicit mode toggle to prevent pointer conflict.

Top Toolbar modes (non-negotiable)

Graph Edit: Graph interactive, Dock panels inert (locked / pointer-events off).

Dock Arrange: Dock interactive (drag/resize), Graph inert.

Perform: both mostly locked; big outputs; minimal UI noise.

This avoids “why can’t I click/drag this” chaos.

2) Core Data Model: Patch JSON (single source of truth)

Patch JSON drives everything: graph, runtime, dock layout.

Patch shape

meta: name, version, createdAt

nodes[]: typed nodes with params + UI position

edges[]: connections between ports (with weight/polarity/smoothing)

dock[]: pinned panels (what to show, where, size)

theme: UI CSS variables (separate from output palettes)

palettes: per-output palette control (single color or gradient)

Node schema (minimal)

id, type

params: key/value numeric + enums

ui: {x,y,w,h,collapsed}

ports:

inputs[]: {id,name,kind}

outputs[]: {id,name,kind}

Edge schema (important)

Each edge is an explicit modulation/control or media route:

id

from: {nodeId, portId}

to: {nodeId, portId}

enabled: boolean

gain: number (default 1.0)

polarity: +1 | -1 (default +1)

slewMs: number (default 60–200ms depending on path)

clamp: {min,max} optional

tags: e.g. ["feedbackCandidate"] (for safety system)

3) Strong Typing: Port Kinds + Connection Rules

Do not allow arbitrary connections. Use typed ports and validate edges.

Port kinds

control.scalar (float)

control.event (trigger)

audio.signal (WebAudio node or AudioWorklet stream)

audio.analyser (time/freq data)

video.frame (HTMLVideoElement/VideoFrame handle)

gl.texture (WebGL texture handle)

gl.fbo (framebuffer/rt texture)

viz.draw (renderable source)

output.canvas (final draw target)

Valid connections (examples)

control.scalar -> audio.param ✅ (via setter w/ slew)

control.scalar -> gl.uniform ✅

audio.signal -> audio.signal ✅ (WebAudio routing)

audio.signal -> audio.analyser ✅

video.frame -> gl.texture ✅

gl.texture/fbo -> viz.draw -> output.canvas ✅

video.frame -> output.canvas ✅ (raw webcam panel, non-WebGL ok)

Invalid:

audio.signal -> control.scalar ❌ (unless via explicit analyser->control node)

video.frame -> audio.signal ❌ (unless explicit audio extraction node)

control.scalar -> video.frame ❌

4) Runtime Architecture (compile patch → engines)
A) Control Engine (frame loop)

Evaluates control.scalar graph at 60fps (or 30fps on mobile).

Applies slew/EMA/clamps per edge.

Updates:

WebAudio params (gain, freq, filter cutoff…)

WebGL uniforms (blend amount, kaleido slices, opacity…)

Node internal states (envelopes/LFOs)

B) Audio Engine (WebAudio)

Nodes compile to WebAudio nodes.

One master bus with limiter/governor (cannot be bypassed).

Expose analysers:

waveform (time-domain)

optional FFT (freq)

C) Visual Engine (WebGL-first)

WebGL pipeline renders textures/passes.

Keeps a registry of:

textures for webcam/expression/composite

FBOs for multi-pass effects

Output nodes render to one or more canvases (dock panels).

Fallback

If WebGL context fails:

Expression uses Canvas2D fallback (simpler)

Webcam raw stays functional

Waveform stays functional

5) Node Library (MVP set)
Inputs

WebcamIn: video.frame out

MicIn (optional later): audio.signal out

Clock: phase/BPM, control.scalar + control.event out

Audio

Oscillator: audio.signal out, params: freq, shape

Filter: audio.signal in/out

VCA: audio.signal in/out, param: gain

Pan: audio.signal in/out

Limiter/Governor: audio.signal in/out (hard safety)

Analyser: audio.signal in → audio.analyser out

Visual

ExpressionViz: inputs: (control scalars/state) → outputs: gl.texture (or viz.draw)

WebcamTexture: video.frame in → gl.texture out

Composite: gl.texture A/B in → gl.fbo out (blend mode + opacity)

Kaleidoscope: gl.fbo in → gl.fbo out (slices, rotation, zoom)

WaveformViz: audio.analyser in → viz.draw out (Canvas2D ok initially, WebGL overlay later)

OutputCanvas: viz.draw or gl.fbo in → draws to a specific dock panel

6) Five Outputs (modular, shared state)

We want all five from a single patch without duplication:

Expression Output

ExpressionViz -> OutputCanvas(expressionPanel)

optional WaveformViz overlay

Webcam Output (raw)

WebcamIn -> OutputCanvas(webcamPanel) (draw video directly)

Composite Output

WebcamTexture + ExpressionViz -> Composite -> OutputCanvas(compositePanel)

optional waveform overlay

Kaleidoscope Output

Composite -> Kaleidoscope -> OutputCanvas(kaleidoPanel)

Waveform Output

Analyser(waveform) -> WaveformViz -> OutputCanvas(waveformPanel)

7) Pin-to-Dock Contract (how nodes “open into GridStack”)

Right-click node → Pin to Dock.

Pinned panels are stored in patch.dock[]:

panelId

source: {nodeId, portId} (what to render/monitor)

kind: canvas | meter | scope | video

grid: {x,y,w,h}

options: {blendMode, opacity, paletteId, overlayWaveform}

A pinned node can expose multiple views (choose one on pin):

oscillator → scope / meters

composite → canvas

control node → meter graph

8) Theme + Palette Controls (separate concerns)
Theme (UI only)

CSS vars: bg, panel, text, accent1, accent2, warn, critical.
Stored under patch.theme. Applied globally.

Palettes (visual outputs)

Stored under patch.palettes.
Each palette:

mode: single | gradient

colorA

colorB (if gradient)
Applies to:

waveform stroke/glow

expression colormap

optional kaleido tint

Guardrail: one palette per output, not per node (avoid option explosion).

9) Partial Feedback Loop + Polarity Flip Safety

We allow some feedback (visual metrics influence control/audio), but governed.

Stability metrics (minimum)

E_audio: RMS/peak from analyser

D: divergence from a target band (goal)

D1: rate of divergence

optional V_motion: webcam frame delta (later)

Safety states

Normal

Contain (tighten slew, trim coupling/gain, reduce novelty)

Flip (invert polarity on specific edges tagged as feedback candidates)

Rules (must have hysteresis + hold)

Enter Contain if: E_audio > 0.95 OR D1 > thresholdFast

Enter Flip if: D1 > thresholdFlip sustained for tHoldIn ms (e.g., 250–500ms)

Flip applies ONLY to edges with tags containing feedbackCandidate, and ideally only those contributing most to error.

Flip holds for tMinFlip (e.g., 1–3s) before eligible to exit.

Exit Flip back to Contain/Normal only if D < exitThreshold AND D1 low for tHoldOut.

Transparency

Show a status indicator in toolbar:

Mode: Normal/Contain/Flip

Which edges are flipped (count + highlight)

Provide a “Panic” button: disables all feedback edges + clamps gains.

10) WebGL Tradeoffs (decision already made, but document it)

Pros

real-time compositing and shader effects (kaleido) at speed

clean layering (webcam/expression/waveform)

render-to-texture for multi-output

Cons

higher complexity

need Canvas2D fallback for context loss

more careful resource cleanup

Plan: WebGL primary, graceful fallback.

11) Suggested Build Order (so it ships)

Patch JSON schema + node editor basics (drag/connect/save/load)

Dock pinning + GridStack panels (canvas/video/meter)

WebcamIn + raw webcam panel

WebAudio master + analyser + waveform panel

WebGL pipeline: ExpressionViz + Composite panel

Kaleidoscope post-process panel

Waveform overlay into WebGL composite (optional)

Feedback edges + polarity flip safety + logging

Recording (canvas.captureStream + audio destination → MediaRecorder)

12) Immediate deliverable request

Implement MVP with:

Node editor (typed ports + edge validation)

Pin-to-dock

WebGL pipeline: webcam texture + expression texture + composite output

Separate raw webcam output

Waveform analyser + waveform output panel

Theme controls in toolbar

Palette controls for waveform + expression outputs

Mode toggle (Graph Edit / Dock Arrange / Perform)

Everything else can build on that.
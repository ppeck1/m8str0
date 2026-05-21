// ============================================================================
// WAVEFORMRENDERER.TS — WebGL oscilloscope with multi-source overlay
//
// Supports up to 3 independent audio sources, each rendered in its own colour
// and overlaid additively on the same canvas. The background (grid + centre
// line) is drawn once; each waveform contributes its core + glow on top.
// ============================================================================

import { createProgram, FULLSCREEN_VERT } from '../ShaderManager';

const WAVE_FRAG = `#version 300 es
precision highp float;
in vec2 v_uv;

uniform sampler2D u_waveform0;
uniform sampler2D u_waveform1;
uniform sampler2D u_waveform2;
uniform vec3  u_color0;
uniform vec3  u_color1;
uniform vec3  u_color2;
uniform int   u_count;        // 1–3 active sources
uniform vec2  u_resolution;
uniform float u_lineWidth;
uniform float u_gain;

out vec4 o_color;

vec3 waveContrib(sampler2D tex, vec3 col) {
    float s    = texture(tex, vec2(v_uv.x, 0.5)).r;
    float amp  = (s - 0.5) * 2.0 * u_gain;
    float wY   = 0.5 + amp * 0.5;
    float dy   = abs(v_uv.y - wY) * u_resolution.y;
    float core = 1.0 - smoothstep(u_lineWidth * 0.3, u_lineWidth, dy);
    float glow = (1.0 - smoothstep(u_lineWidth, u_lineWidth * 5.0, dy)) * 0.35;
    return col * max(core, glow) + col * core * 0.55;
}

void main() {
    // Background grid
    float gridH = step(0.995, abs(sin(v_uv.y * 8.0 * 3.14159)));
    float gridV = step(0.995, abs(sin(v_uv.x * 8.0 * 3.14159)));
    vec3  bg    = vec3(0.04, 0.04, 0.07) + (gridH + gridV) * 0.03;

    // Centre line (tinted by primary source colour)
    float ctr = (1.0 - smoothstep(0.3, 1.2, abs(v_uv.y - 0.5) * u_resolution.y)) * 0.12;
    bg += u_color0 * ctr;

    // Accumulate waveform contributions
    vec3 acc = vec3(0.0);
    if (u_count >= 1) acc += waveContrib(u_waveform0, u_color0);
    if (u_count >= 2) acc += waveContrib(u_waveform1, u_color1);
    if (u_count >= 3) acc += waveContrib(u_waveform2, u_color2);

    vec3 col = clamp(bg + acc, 0.0, 1.0);
    o_color  = vec4(col, 1.0);
}`;

// ── Public types ─────────────────────────────────────────────────────────────

export interface WaveSource {
  analyser: AnalyserNode | null;
  color:    string;  // hex e.g. '#7c5cbf'
}

// ── Renderer ──────────────────────────────────────────────────────────────────

export class WaveformRenderer {
  private gl:         WebGL2RenderingContext | null = null;
  private prog:       WebGLProgram | null = null;
  private canvas:     HTMLCanvasElement | null = null;

  // Three 1-D waveform textures (slots 0–2)
  private waveTex:    [WebGLTexture | null, WebGLTexture | null, WebGLTexture | null] = [null, null, null];
  private texBufs:    [Uint8Array, Uint8Array, Uint8Array] = [new Uint8Array(0), new Uint8Array(0), new Uint8Array(0)];
  private floatBufs:  [Float32Array, Float32Array, Float32Array] = [
    new Float32Array(512), new Float32Array(512), new Float32Array(512),
  ];

  // ── Lifecycle ─────────────────────────────────────────────────────────────

  init(canvas: HTMLCanvasElement): void {
    this.canvas = canvas;
    const gl = canvas.getContext('webgl2', { antialias: false, alpha: false });
    if (!gl) return;
    this.gl = gl;
    this.prog = createProgram(gl, FULLSCREEN_VERT, WAVE_FRAG);

    for (let i = 0; i < 3; i++) {
      const t = gl.createTexture()!;
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      // Upload 1-pixel flat silence placeholder
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE,
        new Uint8Array([128, 128, 128, 255]));
      this.waveTex[i] = t;
    }
  }

  /** Render multiple waveform sources overlaid on the same canvas. */
  renderMultiple(
    sources:   WaveSource[],
    lineWidth: number = 2,
    gain:      number = 1,
  ): void {
    const { gl, canvas, prog } = this;
    if (!gl || !canvas || !prog) return;

    const count = Math.min(sources.length, 3);
    const W = canvas.width, H = canvas.height;
    gl.viewport(0, 0, W, H);

    // Upload waveform data for each active source
    for (let i = 0; i < count; i++) {
      this.uploadWaveform(gl, i, sources[i].analyser);
    }

    gl.useProgram(prog);
    const loc = (n: string) => gl.getUniformLocation(prog!, n);

    // Bind all three texture slots (unused slots stay as flat-silence placeholder)
    for (let i = 0; i < 3; i++) {
      gl.activeTexture(gl.TEXTURE0 + i);
      gl.bindTexture(gl.TEXTURE_2D, this.waveTex[i]);
      gl.uniform1i(loc(`u_waveform${i}`), i);
    }

    // Per-source colours
    for (let i = 0; i < 3; i++) {
      const hex = i < count ? sources[i].color : '#000000';
      const [r, g, b] = hexToRGB(hex);
      gl.uniform3f(loc(`u_color${i}`), r, g, b);
    }

    gl.uniform1i(loc('u_count'),      count);
    gl.uniform2f(loc('u_resolution'), W, H);
    gl.uniform1f(loc('u_lineWidth'),  lineWidth);
    gl.uniform1f(loc('u_gain'),       gain);
    gl.drawArrays(gl.TRIANGLES, 0, 6);
  }

  /** Convenience wrapper — single source (backward compat). */
  render(analyser: AnalyserNode | null, colorHex: string, lineWidth = 2, gain = 1): void {
    this.renderMultiple([{ analyser, color: colorHex }], lineWidth, gain);
  }

  dispose(): void {
    const { gl } = this;
    if (!gl) return;
    if (this.prog) gl.deleteProgram(this.prog);
    for (const t of this.waveTex) {
      if (t) gl.deleteTexture(t);
    }
    this.gl = null;
  }

  // ── Private ───────────────────────────────────────────────────────────────

  private uploadWaveform(
    gl:      WebGL2RenderingContext,
    slot:    number,
    analyser: AnalyserNode | null,
  ): void {
    const bufLen = analyser ? analyser.fftSize : 512;
    if (this.floatBufs[slot].length !== bufLen) {
      this.floatBufs[slot] = new Float32Array(bufLen);
    }
    if (analyser) {
      analyser.getFloatTimeDomainData(this.floatBufs[slot]);
    } else {
      this.floatBufs[slot].fill(0);
    }

    if (this.texBufs[slot].length !== bufLen * 4) {
      this.texBufs[slot] = new Uint8Array(bufLen * 4);
    }
    for (let i = 0; i < bufLen; i++) {
      const v  = Math.max(-1, Math.min(1, this.floatBufs[slot][i]));
      const u8 = Math.round((v + 1) * 0.5 * 255);
      this.texBufs[slot][i * 4    ] = u8;
      this.texBufs[slot][i * 4 + 1] = u8;
      this.texBufs[slot][i * 4 + 2] = u8;
      this.texBufs[slot][i * 4 + 3] = 255;
    }

    gl.bindTexture(gl.TEXTURE_2D, this.waveTex[slot]);
    gl.texImage2D(
      gl.TEXTURE_2D, 0, gl.RGBA, bufLen, 1, 0,
      gl.RGBA, gl.UNSIGNED_BYTE, this.texBufs[slot],
    );
  }
}

function hexToRGB(hex: string): [number, number, number] {
  const c = hex.replace('#', '');
  return [
    parseInt(c.slice(0, 2), 16) / 255,
    parseInt(c.slice(2, 4), 16) / 255,
    parseInt(c.slice(4, 6), 16) / 255,
  ];
}

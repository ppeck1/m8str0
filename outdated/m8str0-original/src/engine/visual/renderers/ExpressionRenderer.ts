// ============================================================================
// EXPRESSIONRENDERER.TS — Curl-noise Gaussian field (generative, audio-reactive)
//
// The field is driven by a multi-octave curl-noise advection loop. Audio
// energy injects new luminance bursts; speed/density/coherence/color are all
// CV-addressable. Ping-pong FBO gives persistent fluid trails.
// ============================================================================

import { createProgram, createFBO, resizeFBO, FULLSCREEN_VERT, COPY_FRAG, type FBOTarget } from '../ShaderManager';

// ── Curl-noise field shader ──────────────────────────────────────────────────
const EXPR_FRAG = `#version 300 es
precision highp float;
in vec2 v_uv;

uniform sampler2D u_prev;
uniform vec2  u_resolution;
uniform float u_time;
uniform float u_energy;
uniform float u_speed;
uniform float u_color;
uniform float u_density;
uniform float u_coherence;
uniform float u_decay;

out vec4 o_color;

float hash(vec2 p) {
    p = fract(p * vec2(443.897, 441.423));
    p += dot(p, p + 19.19);
    return fract(p.x * p.y);
}
float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3. - 2. * f);
    return mix(
        mix(hash(i),         hash(i + vec2(1.,0.)), f.x),
        mix(hash(i+vec2(0.,1.)), hash(i + vec2(1.,1.)), f.x), f.y);
}
vec2 curl(vec2 p) {
    float e = 0.005;
    return vec2(
        noise(p + vec2(0., e)) - noise(p - vec2(0., e)),
        noise(p - vec2(e, 0.)) - noise(p + vec2(e, 0.))
    ) / (2. * e);
}
vec3 hsv2rgb(vec3 c) {
    vec4 K = vec4(1., 2./3., 1./3., 3.);
    vec3 p = abs(fract(c.xxx + K.xyz) * 6. - K.www);
    return c.z * mix(K.xxx, clamp(p - K.xxx, 0., 1.), c.y);
}

void main() {
    vec2 uv = v_uv;
    float t   = u_time * (0.04 + u_speed * 0.14);
    float sc  = 1.5 + u_density * 3.0;
    float spd = (0.003 + u_speed * 0.018) * (1.0 + u_energy * 2.2);

    vec2 flow  = curl(uv * sc       + vec2(t * 0.7,  t * 0.5)) * spd;
         flow += curl(uv * sc * 2.0 + vec2(t * -0.4, t * 1.1)) * spd * 0.45;

    vec4 prev = texture(u_prev, uv - flow);
    float eff_decay = mix(0.90, 0.994, u_decay) * (1.0 - u_energy * 0.05);
    prev.rgb *= eff_decay;

    float n1 = noise(uv * (2.0 + u_density * 4.0) + t * 0.5);
    float n2 = noise(uv * (4.0 + u_density * 7.0) - vec2(t * 0.3, t * 0.6));
    float field  = n1 * n2;
    float inject = smoothstep(0.45, 0.85, field) * (0.25 + u_energy * 2.8);

    float hue = u_color + t * 0.025 + n1 * 0.25;
    float sat = 0.75 + u_energy * 0.25;
    vec3  addColor = hsv2rgb(vec3(fract(hue), sat, 0.95)) * inject;

    float chaos = (1.0 - u_coherence) * u_energy * 0.08;
    addColor += hash(uv + vec2(t, -t * 0.7)) * chaos;

    o_color = vec4(prev.rgb + addColor, 1.0);
}`;

// ── Public types ─────────────────────────────────────────────────────────────

export interface ExpressionParams {
  energy:    number;   // 0–1 — audio energy injection
  speed:     number;   // 0–1 — flow animation speed
  color:     number;   // 0–1 — hue base (CV-driven)
  density:   number;   // 0–1 — noise spatial scale
  coherence: number;   // 0–1 — chaos vs. smooth
  decay:     number;   // 0–0.999 — trail persistence
}

// ── Renderer ──────────────────────────────────────────────────────────────────

export class ExpressionRenderer {
  private gl:        WebGL2RenderingContext | null = null;
  private exprProg:  WebGLProgram | null = null;
  private copyProg:  WebGLProgram | null = null;
  private fbos:      [FBOTarget | null, FBOTarget | null] = [null, null];
  private current    = 0;
  private canvas:    HTMLCanvasElement | null = null;
  private startTime  = performance.now();

  // ── Lifecycle ─────────────────────────────────────────────────────────────

  init(canvas: HTMLCanvasElement): void {
    this.canvas = canvas;
    const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, preserveDrawingBuffer: true });
    if (!gl) { console.error('ExpressionRenderer: WebGL2 not available'); return; }
    this.gl = gl;

    try {
      this.exprProg = createProgram(gl, FULLSCREEN_VERT, EXPR_FRAG);
      this.copyProg = createProgram(gl, FULLSCREEN_VERT, COPY_FRAG);
    } catch (e) { console.error('ExpressionRenderer shader error:', e); return; }

    this.ensureFBOs();
  }

  render(params: ExpressionParams): void {
    const { gl, canvas } = this;
    if (!gl || !canvas || !this.exprProg || !this.copyProg) return;

    const W = canvas.width, H = canvas.height;
    this.ensureFBOs();
    const read  = this.fbos[this.current]!;
    const write = this.fbos[1 - this.current]!;
    const time  = (performance.now() - this.startTime) / 1000;

    // ── Field pass → write FBO ──────────────────────────────────────────────
    gl.bindFramebuffer(gl.FRAMEBUFFER, write.fbo);
    gl.viewport(0, 0, W, H);
    gl.useProgram(this.exprProg);
    this.setUniforms(gl, this.exprProg, params, time, read.texture);
    gl.drawArrays(gl.TRIANGLES, 0, 6);

    // ── Blit to screen ───────────────────────────────────────────────────────
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, W, H);
    gl.useProgram(this.copyProg);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, write.texture);
    gl.uniform1i(gl.getUniformLocation(this.copyProg, 'u_tex'), 0);
    gl.drawArrays(gl.TRIANGLES, 0, 6);

    this.current = 1 - this.current;
  }

  getCanvas(): HTMLCanvasElement | null { return this.canvas; }

  dispose(): void {
    const { gl } = this;
    if (!gl) return;
    if (this.exprProg) gl.deleteProgram(this.exprProg);
    if (this.copyProg) gl.deleteProgram(this.copyProg);
    for (const f of this.fbos) {
      if (f) { gl.deleteFramebuffer(f.fbo); gl.deleteTexture(f.texture); }
    }
    this.gl = null;
  }

  // ── Private ───────────────────────────────────────────────────────────────

  private ensureFBOs(): void {
    const { gl, canvas } = this;
    if (!gl || !canvas) return;
    const W = canvas.width, H = canvas.height;
    this.fbos[0] = resizeFBO(gl, this.fbos[0] ?? createFBO(gl, W, H), W, H);
    this.fbos[1] = resizeFBO(gl, this.fbos[1] ?? createFBO(gl, W, H), W, H);
  }

  private setUniforms(
    gl:      WebGL2RenderingContext,
    prog:    WebGLProgram,
    p:       ExpressionParams,
    time:    number,
    prevTex: WebGLTexture,
  ): void {
    const loc = (n: string) => gl.getUniformLocation(prog, n);
    const { canvas } = this;
    if (!canvas) return;

    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, prevTex);
    gl.uniform1i(loc('u_prev'), 0);

    gl.uniform2f(loc('u_resolution'), canvas.width, canvas.height);
    gl.uniform1f(loc('u_time'),      time);
    gl.uniform1f(loc('u_energy'),    p.energy);
    gl.uniform1f(loc('u_speed'),     p.speed);
    gl.uniform1f(loc('u_color'),     p.color);
    gl.uniform1f(loc('u_density'),   p.density);
    gl.uniform1f(loc('u_coherence'), p.coherence);
    gl.uniform1f(loc('u_decay'),     p.decay);
  }
}

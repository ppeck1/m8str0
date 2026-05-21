// ============================================================================
// KALEIDOSCOPERENDERER.TS — Curl-noise field + kaleidoscope mirror
//
// Stage 1: curl-noise advection field (now CV-parameterised, not hardcoded).
// Stage 2: optional webcam video blended with the curl-noise source.
// Stage 3: kaleidoscope mirror applied to the blended result.
// ============================================================================

import { createProgram, createFBO, resizeFBO, FULLSCREEN_VERT, COPY_FRAG, type FBOTarget } from '../ShaderManager';

// ── Stage 1: curl-noise generative field ─────────────────────────────────────
const SOURCE_FRAG = `#version 300 es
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
        mix(hash(i), hash(i+vec2(1,0)), f.x),
        mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y);
}
vec2 curl(vec2 p) {
    float e = 0.005;
    return vec2(
        noise(p+vec2(0,e)) - noise(p-vec2(0,e)),
        noise(p-vec2(e,0)) - noise(p+vec2(e,0))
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
    float sc  = 1.5 + u_density * 3.;
    float spd = (0.003 + u_speed * 0.018) * (1. + u_energy * 2.2);

    vec2 flow  = curl(uv * sc      + vec2(t * 0.7, t * 0.5)) * spd;
         flow += curl(uv * sc * 2. + vec2(t * -0.4, t * 1.1)) * spd * 0.45;

    vec4 prev = texture(u_prev, uv - flow);
    float eff_decay = mix(0.90, 0.994, u_decay) * (1. - u_energy * 0.05);
    prev.rgb *= eff_decay;

    float n1 = noise(uv * (2. + u_density * 4.) + t * 0.5);
    float n2 = noise(uv * (4. + u_density * 7.) - vec2(t * 0.3, t * 0.6));
    float field  = n1 * n2;
    float inject = smoothstep(0.45, 0.85, field) * (0.25 + u_energy * 2.8);

    float hue = u_color + t * 0.025 + n1 * 0.25;
    float sat = 0.75 + u_energy * 0.25;
    vec3  addColor = hsv2rgb(vec3(fract(hue), sat, 0.95)) * inject;

    float chaos = (1. - u_coherence) * u_energy * 0.08;
    addColor += hash(uv + vec2(t, -t * 0.7)) * chaos;

    o_color = vec4(prev.rgb + addColor, 1.0);
}`;

// ── Stage 2: kaleidoscope mirror — accepts curl-noise + optional webcam ───────
const KALEIDO_FRAG = `#version 300 es
precision highp float;
in vec2 v_uv;

uniform sampler2D u_texture;    // curl-noise source
uniform sampler2D u_webcam;     // webcam video (optional)
uniform vec2  u_resolution;
uniform float u_slices;
uniform float u_rotation;
uniform float u_zoom;
uniform float u_time;
uniform int   u_hasWebcam;      // 1 if webcam texture is valid
uniform float u_webcamBlend;    // 0=full curl-noise, 1=full webcam

out vec4 o_color;

#define PI 3.14159265358979

void main() {
    vec2 uv = v_uv - 0.5;
    uv.x *= u_resolution.x / u_resolution.y;
    uv /= max(u_zoom, 0.01);

    float angle  = atan(uv.y, uv.x) + u_rotation;
    float radius = length(uv);

    float slice = PI / u_slices;
    angle       = mod(angle, 2.0 * slice);
    if (angle > slice) angle = 2.0 * slice - angle;
    angle += u_time * 0.04;

    vec2 kUV  = vec2(cos(angle), sin(angle)) * radius * 0.5 + 0.5;
    float vig = 1.0 - smoothstep(0.35, 0.5, radius);

    vec4 curlColor = texture(u_texture, kUV);
    vec4 col       = curlColor;

    if (u_hasWebcam == 1 && u_webcamBlend > 0.001) {
        // Flip V for webcam (top-to-bottom video)
        vec2 vidUV   = vec2(kUV.x, 1.0 - kUV.y);
        vec4 webcam  = texture(u_webcam, vidUV);
        // Screen blend so bright field + webcam combine nicely
        vec3 blended = 1.0 - (1.0 - curlColor.rgb) * (1.0 - webcam.rgb * u_webcamBlend);
        col = vec4(blended, 1.0);
    }

    o_color = vec4(col.rgb * vig, 1.0);
}`;

// ── Types ────────────────────────────────────────────────────────────────────

export interface KaleidoscopeParams {
  slices:      number;   // 2–32
  rotation:    number;   // 0–1 → 0–2π
  zoom:        number;   // 0.1–4
  // Source field CV params (now driven externally instead of hardcoded)
  energy:      number;   // 0–1
  speed:       number;   // 0–1
  color:       number;   // 0–1
  density:     number;   // 0–1
  coherence:   number;   // 0–1
  decay:       number;   // 0–0.999
  // Webcam integration
  webcamBlend: number;   // 0–1  (0=curl-noise only, 1=webcam only)
  video:       HTMLVideoElement | null;
}

// ── Renderer ─────────────────────────────────────────────────────────────────

export class KaleidoscopeRenderer {
  private gl:          WebGL2RenderingContext | null = null;
  private sourceProg:  WebGLProgram | null = null;
  private copyProg:    WebGLProgram | null = null;
  private kaleidoProg: WebGLProgram | null = null;
  private fbos:        [FBOTarget | null, FBOTarget | null] = [null, null];
  private current      = 0;
  private canvas:      HTMLCanvasElement | null = null;
  private startTime    = performance.now();

  // Reusable webcam texture
  private vidTex:      WebGLTexture | null = null;

  init(canvas: HTMLCanvasElement): void {
    this.canvas = canvas;
    const gl = canvas.getContext('webgl2', { antialias: false, alpha: false });
    if (!gl) return;
    this.gl = gl;

    try {
      this.sourceProg  = createProgram(gl, FULLSCREEN_VERT, SOURCE_FRAG);
      this.copyProg    = createProgram(gl, FULLSCREEN_VERT, COPY_FRAG);
      this.kaleidoProg = createProgram(gl, FULLSCREEN_VERT, KALEIDO_FRAG);
    } catch (e) { console.error('KaleidoscopeRenderer shader error:', e); return; }

    // Video texture
    this.vidTex = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, this.vidTex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    // Black pixel placeholder
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 255]));

    this.ensureFBOs();
  }

  render(_sourceCanvas: HTMLCanvasElement | null, params: KaleidoscopeParams): void {
    const { gl, canvas, sourceProg, copyProg, kaleidoProg } = this;
    if (!gl || !canvas || !sourceProg || !copyProg || !kaleidoProg) return;

    const W = canvas.width, H = canvas.height;
    this.ensureFBOs();

    const read  = this.fbos[this.current]!;
    const write = this.fbos[1 - this.current]!;
    const time  = (performance.now() - this.startTime) / 1000;

    // ── Stage 1: curl-noise → write FBO ─────────────────────────────────────
    gl.bindFramebuffer(gl.FRAMEBUFFER, write.fbo);
    gl.viewport(0, 0, W, H);
    gl.useProgram(sourceProg);
    this.setSourceUniforms(gl, sourceProg, read.texture, time, params);
    gl.drawArrays(gl.TRIANGLES, 0, 6);
    this.current = 1 - this.current;

    // ── Upload webcam frame if active ────────────────────────────────────────
    const videoReady = params.video &&
      params.video.readyState >= 2 &&
      params.video.videoWidth > 0;
    if (videoReady && this.vidTex) {
      gl.bindTexture(gl.TEXTURE_2D, this.vidTex);
      try {
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, params.video!);
      } catch { /* not yet ready */ }
    }

    // ── Stage 2: kaleidoscope mirror → screen ────────────────────────────────
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, W, H);
    gl.useProgram(kaleidoProg);
    const loc = (n: string) => gl.getUniformLocation(kaleidoProg!, n);

    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, write.texture);
    gl.uniform1i(loc('u_texture'), 0);

    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, this.vidTex);
    gl.uniform1i(loc('u_webcam'), 1);

    gl.uniform2f(loc('u_resolution'), W, H);
    gl.uniform1f(loc('u_slices'),     Math.max(2, Math.round(params.slices)));
    gl.uniform1f(loc('u_rotation'),   params.rotation * 2 * Math.PI);
    gl.uniform1f(loc('u_zoom'),       params.zoom);
    gl.uniform1f(loc('u_time'),       time);
    gl.uniform1i(loc('u_hasWebcam'),  videoReady ? 1 : 0);
    gl.uniform1f(loc('u_webcamBlend'), params.webcamBlend);

    gl.drawArrays(gl.TRIANGLES, 0, 6);

    void copyProg; // retained for potential future use
  }

  dispose(): void {
    const { gl } = this;
    if (!gl) return;
    if (this.sourceProg)  gl.deleteProgram(this.sourceProg);
    if (this.copyProg)    gl.deleteProgram(this.copyProg);
    if (this.kaleidoProg) gl.deleteProgram(this.kaleidoProg);
    if (this.vidTex)      gl.deleteTexture(this.vidTex);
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

  private setSourceUniforms(
    gl:      WebGL2RenderingContext,
    prog:    WebGLProgram,
    prevTex: WebGLTexture,
    time:    number,
    p:       KaleidoscopeParams,
  ): void {
    const loc = (n: string) => gl.getUniformLocation(prog, n);
    const { canvas } = this;
    if (!canvas) return;

    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, prevTex);
    gl.uniform1i(loc('u_prev'),      0);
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

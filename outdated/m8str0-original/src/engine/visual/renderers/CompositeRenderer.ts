// ============================================================================
// COMPOSITERENDERER.TS — Particle-based transverse waveform oscilloscope
//
// Each audio sample is mapped to an independent glowing particle arranged in a
// ring (polar coordinates). Ping-pong FBO gives persistent fluid trails so
// particles appear to drift rather than jump. Optional webcam overlay via
// screen blend.
// ============================================================================

import { createProgram, createFBO, resizeFBO, FULLSCREEN_VERT, COPY_FRAG, type FBOTarget } from '../ShaderManager';

// ── Particle waveform GLSL ───────────────────────────────────────────────────
const COMPOSITE_FRAG = `#version 300 es
precision highp float;
in vec2 v_uv;

uniform sampler2D u_prev;       // ping-pong trail
uniform sampler2D u_waveform;   // 1-D waveform strip (r = amplitude 0..1)
uniform sampler2D u_video;      // webcam frame (optional)
uniform vec2  u_resolution;
uniform float u_time;
uniform float u_energy;         // 0-1  amplitude scale
uniform float u_decay;          // 0-1  trail persistence
uniform float u_color;          // 0-1  hue base
uniform float u_particleSize;   // 0-1  dot radius scale
uniform int   u_hasWebcam;      // 1 if webcam texture is valid
uniform float u_webcamBlend;    // 0-1  webcam mix amount

out vec4 o_color;

const float PI  = 3.14159265358979;
const float TAU = 6.28318530717959;
const int   N   = 64;          // discrete particle count around the ring

vec3 hsv2rgb(vec3 c) {
    vec4 K = vec4(1., 2./3., 1./3., 3.);
    vec3 p = abs(fract(c.xxx + K.xyz) * 6. - K.www);
    return c.z * mix(K.xxx, clamp(p - K.xxx, 0., 1.), c.y);
}

void main() {
    float aspect = u_resolution.x / u_resolution.y;
    vec2  cen    = (v_uv - 0.5) * vec2(aspect, 1.0) * 2.1;
    float radius = length(cen);
    float angle  = atan(cen.y, cen.x) + PI;  // 0 .. TAU

    // Which particle index is nearest to this fragment's angle?
    float normalA = angle / TAU;
    int   sampleI = int(normalA * float(N));

    float brightness = 0.0;
    float hueMix     = 0.0;

    // Check the 7 nearest particle positions (±3 from current index)
    for (int di = -3; di <= 3; di++) {
        int si = ((sampleI + di) % N + N) % N;

        // Sample waveform at this particle's angle
        float u   = (float(si) + 0.5) / float(N);
        float raw = texture(u_waveform, vec2(u, 0.5)).r;
        float amp = (raw - 0.5) * 2.0;   // -1..+1

        // Inner ring: primary waveform signal
        float pAngle  = (float(si) + 0.5) / float(N) * TAU;
        float pRadius = 0.36 + amp * 0.19 * (0.4 + u_energy * 1.6);
        vec2  pPos    = vec2(cos(pAngle), sin(pAngle)) * pRadius;

        float d2      = dot(cen - pPos, cen - pPos);
        float wCore   = 0.013 + 0.007 * u_energy + 0.012 * u_particleSize;
        float wHalo   = wCore * 3.5;
        float g = exp(-d2 / (wCore * wCore)) * 0.95
                + exp(-d2 / (wHalo * wHalo)) * 0.30;

        // Outer ring: second harmonic when energy is high (independent motion)
        float pRadius2 = 0.55 + amp * 0.11 * u_energy;
        vec2  pPos2    = vec2(cos(pAngle + 0.12), sin(pAngle + 0.12)) * pRadius2;
        float d2b      = dot(cen - pPos2, cen - pPos2);
        float wCore2   = wCore * 1.3;
        float g2       = exp(-d2b / (wCore2 * wCore2)) * 0.45 * u_energy;

        brightness += g + g2;
        hueMix     += (float(si) / float(N)) * (g + g2);
    }

    brightness = clamp(brightness, 0.0, 3.0);

    float normHue = brightness > 0.001 ? hueMix / brightness : 0.0;
    float hue     = u_color + angle / TAU * 0.30 + u_time * 0.018 + normHue * 0.12;
    float sat     = 0.82 + u_energy * 0.18;
    vec3  col     = hsv2rgb(vec3(fract(hue), sat, 1.0)) * brightness;

    // Vignette — dark center hole + soft outer fade
    float vig = smoothstep(0.04, 0.16, radius) * smoothstep(1.18, 0.78, radius);
    col *= vig;

    // Webcam overlay (screen blend — preserves particle brightness)
    if (u_hasWebcam == 1 && u_webcamBlend > 0.001) {
        vec4 vid     = texture(u_video, vec2(v_uv.x, 1.0 - v_uv.y));
        vec3 blended = 1.0 - (1.0 - col) * (1.0 - vid.rgb * u_webcamBlend * 0.6);
        col = blended;
    }

    // Persistent trails (ping-pong FBO)
    vec4 prev = texture(u_prev, v_uv);
    float eff_decay = 0.875 + u_decay * 0.115;  // 0.875 (fast) → 0.990 (frozen)
    prev.rgb *= eff_decay;

    o_color = vec4(max(prev.rgb, col), 1.0);
}`;

// ── Public types ─────────────────────────────────────────────────────────────

export interface CompositeParams {
  energy:       number;              // 0–1  audio energy
  color:        number;              // 0–1  hue base
  decay:        number;              // 0–1  trail persistence
  particleSize: number;              // 0–1  dot radius scale
  webcamBlend:  number;              // 0–1  webcam overlay mix
  analyser:     AnalyserNode | null; // waveform source
  video:        HTMLVideoElement | null; // webcam source
}

// ── Renderer ──────────────────────────────────────────────────────────────────

export class CompositeRenderer {
  private gl:       WebGL2RenderingContext | null = null;
  private compProg: WebGLProgram | null = null;
  private copyProg: WebGLProgram | null = null;
  private fbos:     [FBOTarget | null, FBOTarget | null] = [null, null];
  private current   = 0;
  private canvas:   HTMLCanvasElement | null = null;
  private startTime = performance.now();

  // Waveform texture (1D, updated every frame)
  private waveTex:  WebGLTexture | null = null;
  private texBuf:   Uint8Array = new Uint8Array(0);
  private floatBuf: Float32Array = new Float32Array(256);

  // Reusable video texture
  private vidTex:   WebGLTexture | null = null;

  // ── Lifecycle ─────────────────────────────────────────────────────────────

  init(canvas: HTMLCanvasElement): void {
    this.canvas = canvas;
    const gl = canvas.getContext('webgl2', { antialias: false, alpha: false });
    if (!gl) { console.error('CompositeRenderer: WebGL2 not available'); return; }
    this.gl = gl;

    try {
      this.compProg = createProgram(gl, FULLSCREEN_VERT, COMPOSITE_FRAG);
      this.copyProg = createProgram(gl, FULLSCREEN_VERT, COPY_FRAG);
    } catch (e) { console.error('CompositeRenderer shader error:', e); return; }

    // Waveform 1D texture
    this.waveTex = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, this.waveTex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); // nearest for particle effect
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

    // Video texture (reused, only uploaded when active)
    this.vidTex = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, this.vidTex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    // Upload a 1×1 black pixel so the texture is always valid
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 255]));

    this.ensureFBOs();
  }

  render(params: CompositeParams): void {
    const { gl, canvas } = this;
    if (!gl || !canvas || !this.compProg || !this.copyProg || !this.waveTex || !this.vidTex) return;

    const W = canvas.width, H = canvas.height;
    this.ensureFBOs();
    const read  = this.fbos[this.current]!;
    const write = this.fbos[1 - this.current]!;
    const time  = (performance.now() - this.startTime) / 1000;

    // ── Upload waveform ──────────────────────────────────────────────────────
    this.uploadWaveform(gl, params.analyser);

    // ── Upload webcam frame (if available) ───────────────────────────────────
    const videoReady = params.video &&
      params.video.readyState >= 2 &&
      params.video.videoWidth > 0;
    if (videoReady) {
      gl.bindTexture(gl.TEXTURE_2D, this.vidTex);
      try {
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, params.video!);
      } catch { /* not yet ready */ }
    }

    // ── Particle pass → write FBO ────────────────────────────────────────────
    gl.bindFramebuffer(gl.FRAMEBUFFER, write.fbo);
    gl.viewport(0, 0, W, H);
    gl.useProgram(this.compProg);
    this.setUniforms(gl, this.compProg, params, time, read.texture, videoReady);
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

  dispose(): void {
    const { gl } = this;
    if (!gl) return;
    if (this.compProg) gl.deleteProgram(this.compProg);
    if (this.copyProg) gl.deleteProgram(this.copyProg);
    if (this.waveTex)  gl.deleteTexture(this.waveTex);
    if (this.vidTex)   gl.deleteTexture(this.vidTex);
    for (const f of this.fbos) {
      if (f) { gl.deleteFramebuffer(f.fbo); gl.deleteTexture(f.texture); }
    }
    this.gl = null;
  }

  // ── Private ───────────────────────────────────────────────────────────────

  private uploadWaveform(gl: WebGL2RenderingContext, analyser: AnalyserNode | null): void {
    // Use a fixed 256-sample waveform for the 64-particle shader
    const bufLen = 256;
    if (this.floatBuf.length !== bufLen) this.floatBuf = new Float32Array(bufLen);

    if (analyser) {
      // Down-sample from analyser's fftSize → 256 slots
      const fullBuf = new Float32Array(analyser.fftSize);
      analyser.getFloatTimeDomainData(fullBuf);
      const step = fullBuf.length / bufLen;
      for (let i = 0; i < bufLen; i++) {
        this.floatBuf[i] = fullBuf[Math.floor(i * step)];
      }
    } else {
      this.floatBuf.fill(0);
    }

    if (this.texBuf.length !== bufLen * 4) this.texBuf = new Uint8Array(bufLen * 4);
    for (let i = 0; i < bufLen; i++) {
      const v  = Math.max(-1, Math.min(1, this.floatBuf[i]));
      const u8 = Math.round((v + 1) * 0.5 * 255);
      this.texBuf[i * 4    ] = u8;
      this.texBuf[i * 4 + 1] = u8;
      this.texBuf[i * 4 + 2] = u8;
      this.texBuf[i * 4 + 3] = 255;
    }

    gl.bindTexture(gl.TEXTURE_2D, this.waveTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, bufLen, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, this.texBuf);
  }

  private ensureFBOs(): void {
    const { gl, canvas } = this;
    if (!gl || !canvas) return;
    const W = canvas.width, H = canvas.height;
    this.fbos[0] = resizeFBO(gl, this.fbos[0] ?? createFBO(gl, W, H), W, H);
    this.fbos[1] = resizeFBO(gl, this.fbos[1] ?? createFBO(gl, W, H), W, H);
  }

  private setUniforms(
    gl:         WebGL2RenderingContext,
    prog:       WebGLProgram,
    p:          CompositeParams,
    time:       number,
    prevTex:    WebGLTexture,
    videoReady: boolean | null | HTMLVideoElement | undefined,
  ): void {
    const loc = (n: string) => gl.getUniformLocation(prog, n);
    const { canvas } = this;
    if (!canvas) return;

    // Slot 0: previous frame (trail)
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, prevTex);
    gl.uniform1i(loc('u_prev'), 0);

    // Slot 1: waveform
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, this.waveTex);
    gl.uniform1i(loc('u_waveform'), 1);

    // Slot 2: webcam video
    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, this.vidTex);
    gl.uniform1i(loc('u_video'), 2);

    gl.uniform2f(loc('u_resolution'),   canvas.width, canvas.height);
    gl.uniform1f(loc('u_time'),         time);
    gl.uniform1f(loc('u_energy'),       p.energy);
    gl.uniform1f(loc('u_decay'),        p.decay);
    gl.uniform1f(loc('u_color'),        p.color);
    gl.uniform1f(loc('u_particleSize'), p.particleSize);
    gl.uniform1i(loc('u_hasWebcam'),    videoReady ? 1 : 0);
    gl.uniform1f(loc('u_webcamBlend'),  p.webcamBlend);
  }
}

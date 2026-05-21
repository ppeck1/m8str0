// ============================================================================
// SHADERMANAGER.TS — Compile, link, cache WebGL2 programs
// ============================================================================

function compileShader(gl: WebGL2RenderingContext, type: number, src: string): WebGLShader {
  const shader = gl.createShader(type)!;
  gl.shaderSource(shader, src);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    const log = gl.getShaderInfoLog(shader) ?? '';
    gl.deleteShader(shader);
    throw new Error(`Shader compile error:\n${log}\n\nSource:\n${src}`);
  }
  return shader;
}

export function createProgram(
  gl:   WebGL2RenderingContext,
  vert: string,
  frag: string
): WebGLProgram {
  const vs   = compileShader(gl, gl.VERTEX_SHADER, vert);
  const fs   = compileShader(gl, gl.FRAGMENT_SHADER, frag);
  const prog = gl.createProgram()!;
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    const log = gl.getProgramInfoLog(prog) ?? '';
    gl.deleteProgram(prog);
    throw new Error(`Program link error:\n${log}`);
  }
  gl.deleteShader(vs);
  gl.deleteShader(fs);
  return prog;
}

/** Standard fullscreen-quad vertex shader for WebGL2 */
export const FULLSCREEN_VERT = `#version 300 es
out vec2 v_uv;
void main() {
    // Embed 2-triangle fullscreen quad without a VBO
    vec2 pos[6];
    pos[0] = vec2(-1.0, -1.0); pos[1] = vec2( 1.0, -1.0); pos[2] = vec2(-1.0,  1.0);
    pos[3] = vec2(-1.0,  1.0); pos[4] = vec2( 1.0, -1.0); pos[5] = vec2( 1.0,  1.0);
    vec2 p = pos[gl_VertexID];
    v_uv = p * 0.5 + 0.5;
    gl_Position = vec4(p, 0.0, 1.0);
}`;

/** Simple copy/blit shader — samples u_tex and outputs it */
export const COPY_FRAG = `#version 300 es
precision highp float;
in vec2 v_uv;
uniform sampler2D u_tex;
out vec4 o_color;
void main() {
    o_color = texture(u_tex, v_uv);
}`;

// ── FBO helpers ───────────────────────────────────────────────────────────────

export interface FBOTarget {
  fbo:     WebGLFramebuffer;
  texture: WebGLTexture;
  width:   number;
  height:  number;
}

export function createFBO(gl: WebGL2RenderingContext, w: number, h: number): FBOTarget {
  const texture = gl.createTexture()!;
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

  const fbo = gl.createFramebuffer()!;
  gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);

  return { fbo, texture, width: w, height: h };
}

export function resizeFBO(gl: WebGL2RenderingContext, target: FBOTarget, w: number, h: number): FBOTarget {
  if (target.width === w && target.height === h) return target;
  gl.deleteTexture(target.texture);
  gl.deleteFramebuffer(target.fbo);
  return createFBO(gl, w, h);
}

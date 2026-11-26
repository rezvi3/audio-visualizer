/**
 * Hardware-Accelerated WebGL2 CRT Phosphor Bloom, Radial Chromatic Dispersion,
 * and Barrel Lens Post-Processing Shader Pipeline.
 *
 * Renders the 2D visualizer frame through a custom GLSL ES 3.00 fragment shader
 * and composites back onto the main canvas so both 60fps preview and 4K MediaRecorder
 * video exports capture GPU shader optics seamlessly.
 */
export interface WebGLShaderUniforms {
  bloom: number;
  aberration: number;
  scanlines: number;
  curvature: number;
  beatStrength: number;
  time: number;
}

const VERTEX_SHADER_SRC = `#version 300 es
precision highp float;

const vec2 POS[4] = vec2[4](
  vec2(-1.0, -1.0),
  vec2( 1.0, -1.0),
  vec2(-1.0,  1.0),
  vec2( 1.0,  1.0)
);

const vec2 UV[4] = vec2[4](
  vec2(0.0, 1.0),
  vec2(1.0, 1.0),
  vec2(0.0, 0.0),
  vec2(1.0, 0.0)
);

out vec2 v_uv;

void main() {
  v_uv = UV[gl_VertexID];
  gl_Position = vec4(POS[gl_VertexID], 0.0, 1.0);
}
`;

const FRAGMENT_SHADER_SRC = `#version 300 es
precision highp float;

in vec2 v_uv;
out vec4 outColor;

uniform sampler2D u_tex;
uniform vec2 u_texel;
uniform float u_bloom;
uniform float u_aberration;
uniform float u_scanlines;
uniform float u_curvature;
uniform float u_beat;
uniform float u_time;

vec2 crtWarp(vec2 uv, float amount) {
  if (amount <= 0.001) return uv;
  vec2 cc = uv * 2.0 - 1.0;
  float r2 = dot(cc, cc);
  cc *= 1.0 + amount * 0.28 * r2;
  return cc * 0.5 + 0.5;
}

void main() {
  vec2 uv = crtWarp(v_uv, u_curvature);

  if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) {
    outColor = vec4(0.0, 0.0, 0.0, 1.0);
    return;
  }

  // 1. Radial Chromatic Dispersion (RGB Lens Fringe)
  vec2 dir = uv - vec2(0.5);
  float dist = length(dir);
  vec2 disp = dir * u_aberration * (0.008 + u_beat * 0.008) * (0.4 + dist);

  float r = texture(u_tex, clamp(uv + disp, 0.0, 1.0)).r;
  vec4 centerSample = texture(u_tex, uv);
  float g = centerSample.g;
  float b = texture(u_tex, clamp(uv - disp, 0.0, 1.0)).b;
  vec3 col = vec3(r, g, b);

  // 2. Multi-Tap Kawase-Style HDR Phosphor Bloom
  if (u_bloom > 0.02) {
    vec3 bloomAcc = vec3(0.0);
    vec2 s1 = u_texel * 2.5;
    vec2 s2 = u_texel * 6.0;

    bloomAcc += texture(u_tex, clamp(uv + vec2( s1.x,  s1.y), 0.0, 1.0)).rgb;
    bloomAcc += texture(u_tex, clamp(uv + vec2(-s1.x,  s1.y), 0.0, 1.0)).rgb;
    bloomAcc += texture(u_tex, clamp(uv + vec2( s1.x, -s1.y), 0.0, 1.0)).rgb;
    bloomAcc += texture(u_tex, clamp(uv + vec2(-s1.x, -s1.y), 0.0, 1.0)).rgb;

    bloomAcc += texture(u_tex, clamp(uv + vec2( s2.x,  0.0), 0.0, 1.0)).rgb * 0.65;
    bloomAcc += texture(u_tex, clamp(uv + vec2(-s2.x,  0.0), 0.0, 1.0)).rgb * 0.65;
    bloomAcc += texture(u_tex, clamp(uv + vec2( 0.0,  s2.y), 0.0, 1.0)).rgb * 0.65;
    bloomAcc += texture(u_tex, clamp(uv + vec2( 0.0, -s2.y), 0.0, 1.0)).rgb * 0.65;

    bloomAcc /= 6.6;
    // Soft knee highlight extraction so dark backgrounds stay deep ink black
    float lum = max(bloomAcc.r, max(bloomAcc.g, bloomAcc.b));
    vec3 hdrPeak = bloomAcc * smoothstep(0.12, 0.85, lum);
    col += hdrPeak * u_bloom * (0.48 + u_beat * 0.18);
  }

  // 3. CRT Scanline & Subtle Film Micro-Grain
  if (u_scanlines > 0.01) {
    float scan = sin(uv.y / max(u_texel.y, 0.0005) * 1.5707963) * 0.5 + 0.5;
    col *= 1.0 - u_scanlines * 0.28 * scan;
    float grain = fract(sin(dot(uv + fract(u_time * 0.17), vec2(12.9898, 78.233))) * 43758.5453);
    col += (grain - 0.5) * u_scanlines * 0.035;
  }

  // 4. Subtle CRT Edge Vignette when curvature is engaged
  if (u_curvature > 0.01) {
    float vig = smoothstep(0.95, 0.35, dist * (0.85 + u_curvature * 0.4));
    col *= mix(1.0, vig, min(1.0, u_curvature * 1.6));
  }

  outColor = vec4(clamp(col, 0.0, 1.0), centerSample.a);
}
`;

export class WebGLPostProcessor {
  private glCanvas: HTMLCanvasElement | null = null;
  private gl: WebGL2RenderingContext | null = null;
  private program: WebGLProgram | null = null;
  private texture: WebGLTexture | null = null;
  private vao: WebGLVertexArrayObject | null = null;
  private supported = false;

  private uTexel: WebGLUniformLocation | null = null;
  private uBloom: WebGLUniformLocation | null = null;
  private uAberration: WebGLUniformLocation | null = null;
  private uScanlines: WebGLUniformLocation | null = null;
  private uCurvature: WebGLUniformLocation | null = null;
  private uBeat: WebGLUniformLocation | null = null;
  private uTime: WebGLUniformLocation | null = null;

  constructor() {
    if (typeof document === 'undefined') return;
    try {
      const canvas = document.createElement('canvas');
      const gl = canvas.getContext('webgl2', {
        alpha: true,
        premultipliedAlpha: true,
        antialias: false,
        depth: false,
        stencil: false,
      });
      if (!gl) return;

      canvas.addEventListener('webglcontextlost', (e) => {
        e.preventDefault();
        this.supported = false;
      });

      const vs = this.compileShader(gl, gl.VERTEX_SHADER, VERTEX_SHADER_SRC);
      const fs = this.compileShader(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER_SRC);
      if (!vs || !fs) return;

      const prog = gl.createProgram();
      if (!prog) return;
      gl.attachShader(prog, vs);
      gl.attachShader(prog, fs);
      gl.linkProgram(prog);

      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
        gl.deleteProgram(prog);
        return;
      }

      const tex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);

      const vao = gl.createVertexArray();

      this.glCanvas = canvas;
      this.gl = gl;
      this.program = prog;
      this.texture = tex;
      this.vao = vao;

      this.uTexel = gl.getUniformLocation(prog, 'u_texel');
      this.uBloom = gl.getUniformLocation(prog, 'u_bloom');
      this.uAberration = gl.getUniformLocation(prog, 'u_aberration');
      this.uScanlines = gl.getUniformLocation(prog, 'u_scanlines');
      this.uCurvature = gl.getUniformLocation(prog, 'u_curvature');
      this.uBeat = gl.getUniformLocation(prog, 'u_beat');
      this.uTime = gl.getUniformLocation(prog, 'u_time');

      this.supported = true;
    } catch {
      this.supported = false;
    }
  }

  public isAvailable(): boolean {
    return this.supported && this.gl !== null && this.glCanvas !== null;
  }

  private compileShader(
    gl: WebGL2RenderingContext,
    type: number,
    source: string
  ): WebGLShader | null {
    const shader = gl.createShader(type);
    if (!shader) return null;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      gl.deleteShader(shader);
      return null;
    }
    return shader;
  }

  public process(
    sourceCanvas: HTMLCanvasElement,
    destCtx: CanvasRenderingContext2D,
    logicalWidth: number,
    logicalHeight: number,
    uniforms: WebGLShaderUniforms
  ): boolean {
    if (!this.supported || !this.gl || !this.glCanvas || !this.program || !this.texture) {
      return false;
    }

    const pixelW = sourceCanvas.width;
    const pixelH = sourceCanvas.height;
    if (pixelW <= 0 || pixelH <= 0) return false;

    const gl = this.gl;
    if (this.glCanvas.width !== pixelW || this.glCanvas.height !== pixelH) {
      this.glCanvas.width = pixelW;
      this.glCanvas.height = pixelH;
    }

    gl.viewport(0, 0, pixelW, pixelH);
    gl.useProgram(this.program);
    gl.bindVertexArray(this.vao);

    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.texture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, sourceCanvas);

    gl.uniform2f(this.uTexel, 1 / pixelW, 1 / pixelH);
    gl.uniform1f(this.uBloom, uniforms.bloom);
    gl.uniform1f(this.uAberration, uniforms.aberration);
    gl.uniform1f(this.uScanlines, uniforms.scanlines);
    gl.uniform1f(this.uCurvature, uniforms.curvature);
    gl.uniform1f(this.uBeat, uniforms.beatStrength);
    gl.uniform1f(this.uTime, uniforms.time);

    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

    if (typeof destCtx.drawImage === 'function') {
      destCtx.save();
      destCtx.globalCompositeOperation = 'copy';
      destCtx.drawImage(this.glCanvas, 0, 0, logicalWidth, logicalHeight);
      destCtx.restore();
      return true;
    }
    return false;
  }
}

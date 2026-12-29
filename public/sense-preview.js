// Live interactive Edinstvo Sense WebGL2 Silk Preview (uses sense.graphics.foundation.v1 GLSL ES 3.00 shader)
import { mountSensePlayground } from "./playground.js";

const VERT = `#version 300 es
precision highp float;
layout(location = 0) in vec2 a_pos;
out vec2 v_uv;
void main() {
  v_uv = a_pos * 0.5 + 0.5;
  gl_Position = vec4(a_pos, 0.0, 1.0);
}`;

const FRAG = `#version 300 es
precision highp float;
in vec2 v_uv;
out vec4 outColor;

uniform float u_time;
uniform float u_seed;
uniform float u_complexity;
uniform vec2 u_resolution;
uniform vec4 u_sem0;
uniform vec4 u_sem1;
uniform vec4 u_sem2;

float hash21(vec2 p) {
  p = fract(p * vec2(127.1, 311.7) + vec2(u_seed * 0.0013, u_seed * 0.0029));
  p += dot(p, p + 34.45);
  return fract(p.x * p.y);
}

float vnoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x),
    mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}

float fbm(vec2 p, int octaves) {
  float v = 0.0;
  float a = 0.52;
  mat2 rot = mat2(0.80, -0.60, 0.60, 0.80);
  for (int i = 0; i < 5; i++) {
    if (i >= octaves) break;
    v += a * vnoise(p);
    p = rot * p * 2.03 + vec2(1.7, 9.2);
    a *= 0.5;
  }
  return v;
}

float silkLayer(vec2 p, float t, float organic, float density, int octaves, float layerOffset) {
  vec2 q = vec2(
    fbm(p + vec2(0.0, layerOffset) + vec2(t * 0.18, -t * 0.12), octaves),
    fbm(p + vec2(5.2, 1.3 + layerOffset) + vec2(-t * 0.14, t * 0.16), octaves)
  );
  vec2 r = p + (q - 0.5) * (0.95 + organic * 0.85);
  float ridge = fbm(r * (1.25 + density * 0.75) + vec2(t * 0.09, -t * 0.07), octaves);
  float fold = sin((r.y * 3.2 + ridge * 4.6 + layerOffset) * 1.45) * 0.5 + 0.5;
  return smoothstep(0.18, 0.88, mix(ridge, fold, 0.52));
}

void main() {
  float aspect = u_resolution.x / max(1.0, u_resolution.y);
  vec2 uv = (v_uv - 0.5) * vec2(aspect, 1.0);

  float energy = u_sem0.x;
  float valence = u_sem0.y;
  float tension = u_sem0.z;
  float warmth = u_sem0.w;
  float depth = u_sem1.x;
  float density = u_sem1.y;
  float organic = u_sem1.z;
  float motion = u_sem1.w;
  float rhythm = u_sem2.y;

  int octaves = u_complexity > 1.5 ? 5 : (u_complexity > 0.5 ? 4 : 3);
  float t = u_time * (0.22 + motion * 0.65);
  float breathe = 0.5 + 0.5 * sin(u_time * (0.65 + rhythm * 1.8));

  float zoom = 1.15 + depth * 0.45 - breathe * 0.06;
  vec2 p0 = uv * zoom;

  float disp = (0.008 + tension * 0.016) * (0.5 + 0.5 * length(uv));
  float sR = silkLayer(p0 + vec2(disp, 0.0), t, organic, density, octaves, 0.0);
  float sG = silkLayer(p0, t, organic, density, octaves, 0.0);
  float sB = silkLayer(p0 - vec2(disp, 0.0), t, organic, density, octaves, 0.0);

  float midLayer = silkLayer(p0 * 1.38 + vec2(0.4, -0.3), t * 1.15, organic, density, max(2, octaves - 1), 2.4);
  float deepLayer = silkLayer(p0 * 0.72 + vec2(-0.25, 0.35), t * 0.75, organic, density, max(2, octaves - 1), 5.1);

  float radial = length(uv * vec2(0.85, 1.05));
  float focusMask = smoothstep(1.25, 0.08, radial * (0.95 - depth * 0.2));
  float opticalVeil = clamp((sG * 0.52 + midLayer * 0.30 + deepLayer * 0.28) * (0.65 + 0.35 * focusMask), 0.0, 1.0);

  vec3 cobaltDeep = vec3(0.06, 0.16, 0.56);
  vec3 cobaltSoft = vec3(0.32, 0.54, 0.94);
  vec3 tealDeep = vec3(0.05, 0.38, 0.46);
  vec3 tealSoft = vec3(0.44, 0.80, 0.76);
  vec3 roseDeep = vec3(0.82, 0.30, 0.48);
  vec3 roseSoft = vec3(0.98, 0.70, 0.80);

  float w1 = smoothstep(0.0, 0.55, warmth);
  float w2 = smoothstep(0.45, 1.0, warmth);
  vec3 deepCol = mix(mix(cobaltDeep, tealDeep, w1), roseDeep, w2);
  vec3 softCol = mix(mix(cobaltSoft, tealSoft, w1), roseSoft, w2);

  vec3 paperBg = mix(vec3(0.95, 0.96, 0.99), vec3(0.99, 0.97, 0.96), valence);
  vec3 chromaVeil = vec3(sR, sG, sB);
  vec3 pigment = mix(softCol, deepCol, smoothstep(0.30, 0.92, opticalVeil));
  float alpha = clamp(opticalVeil * (0.58 + 0.34 * energy) + deepLayer * 0.14, 0.0, 0.94);

  vec3 col = mix(paperBg, pigment, alpha);
  float crest = smoothstep(0.62, 0.94, midLayer) * (0.14 + 0.14 * energy);
  col = mix(col, vec3(1.0, 0.99, 1.0), crest * 0.65);
  col += (chromaVeil - vec3(sG)) * (0.14 + tension * 0.16);

  float grain = (hash21(gl_FragCoord.xy + fract(u_time) * 13.0) - 0.5) * (0.022 + organic * 0.018);
  col = clamp(col + grain, 0.0, 1.0);

  outColor = vec4(col, 1.0);
}`;

const PROFILES = {
  calm: { energy: 0.42, valence: 0.48, tension: 0.18, warmth: 0.12, depth: 0.62, density: 0.45, organic: 0.72, motion: 0.35, rhythm: 0.28 },
  mist: { energy: 0.56, valence: 0.58, tension: 0.25, warmth: 0.52, depth: 0.70, density: 0.58, organic: 0.78, motion: 0.48, rhythm: 0.36 },
  warm: { energy: 0.68, valence: 0.76, tension: 0.34, warmth: 0.92, depth: 0.55, density: 0.62, organic: 0.80, motion: 0.56, rhythm: 0.45 },
  focus: { energy: 0.78, valence: 0.36, tension: 0.64, warmth: 0.18, depth: 0.82, density: 0.74, organic: 0.44, motion: 0.72, rhythm: 0.62 },
};

export function mountSensePreviews(container) {
  const disposers = [];
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;

  for (const stage of container.querySelectorAll("[data-sense-stage]")) {
    const canvas = stage.querySelector("canvas");
    if (!canvas) continue;

    const gl = canvas.getContext("webgl2", { antialias: false, powerPreference: "high-performance" });
    if (!gl) continue;

    const compile = (type, src) => {
      const sh = gl.createShader(type);
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      return gl.getShaderParameter(sh, gl.COMPILE_STATUS) ? sh : null;
    };
    const vs = compile(gl.VERTEX_SHADER, VERT);
    const fs = compile(gl.FRAGMENT_SHADER, FRAG);
    if (!vs || !fs) continue;
    const prog = gl.createProgram();
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) continue;

    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.useProgram(prog);

    const uni = (name) => gl.getUniformLocation(prog, name);
    const uTime = uni("u_time");
    const uSeed = uni("u_seed");
    const uComplexity = uni("u_complexity");
    const uResolution = uni("u_resolution");
    const uSem0 = uni("u_sem0");
    const uSem1 = uni("u_sem1");
    const uSem2 = uni("u_sem2");

    const state = { ...PROFILES.calm };
    const target = { ...PROFILES.calm };

    const syncInputs = () => {
      for (const input of stage.querySelectorAll("input[data-param]")) {
        const key = input.dataset.param;
        if (key in target) {
          input.value = String(target[key]);
          const out = input.parentElement?.querySelector("output");
          if (out) out.textContent = target[key].toFixed(2);
        }
      }
    };

    stage.addEventListener("input", (e) => {
      const input = e.target.closest("input[data-param]");
      if (!input) return;
      const key = input.dataset.param;
      const val = Number(input.value);
      if (Number.isFinite(val) && key in target) {
        target[key] = val;
        const out = input.parentElement?.querySelector("output");
        if (out) out.textContent = val.toFixed(2);
      }
    });

    stage.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-profile]");
      if (!btn) return;
      const preset = PROFILES[btn.dataset.profile];
      if (!preset) return;
      Object.assign(target, preset);
      syncInputs();
      for (const b of stage.querySelectorAll("[data-profile]")) {
        b.setAttribute("aria-pressed", String(b === btn));
      }
    });

    let rafId = 0;
    let alive = true;
    const start = performance.now();

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(2, devicePixelRatio || 1);
      const cw = Math.max(1, Math.round(rect.width * dpr));
      const ch = Math.max(1, Math.round(rect.height * dpr));
      if (canvas.width !== cw || canvas.height !== ch) {
        canvas.width = cw;
        canvas.height = ch;
      }
    };

    const ro = new ResizeObserver(resize);
    ro.observe(canvas);
    resize();
    syncInputs();

    const draw = (now) => {
      if (!alive || !canvas.isConnected) return;
      for (const k of Object.keys(state)) {
        state[k] += (target[k] - state[k]) * 0.08;
      }
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.uniform1f(uTime, reduced ? 4.2 : (now - start) * 0.001);
      gl.uniform1f(uSeed, 42);
      gl.uniform1f(uComplexity, 1.6);
      gl.uniform2f(uResolution, canvas.width, canvas.height);
      gl.uniform4f(uSem0, state.energy, state.valence, state.tension, state.warmth);
      gl.uniform4f(uSem1, state.depth, state.density, state.organic, state.motion);
      gl.uniform4f(uSem2, 0.55, state.rhythm, 0.5, 0.0);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      if (!reduced) rafId = requestAnimationFrame(draw);
    };

    rafId = requestAnimationFrame(draw);
    disposers.push(() => {
      alive = false;
      cancelAnimationFrame(rafId);
      ro.disconnect();
      gl.deleteBuffer(buf);
      gl.deleteProgram(prog);
    });
  }

  for (const pg of container.querySelectorAll("[data-sense-playground]")) {
    disposers.push(mountSensePlayground(pg));
  }

  return () => disposers.forEach((fn) => fn());
}

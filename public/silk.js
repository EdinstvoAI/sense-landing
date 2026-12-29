// Edinstvo Sense WebGL2 Silk Shader — crisp capsule for command/version pills + masked WebGL2 shader for WebGL logo
const VERT = `#version 300 es
in vec2 aPos;
out vec2 vUv;
void main() {
  vUv = aPos * 0.5 + 0.5;
  gl_Position = vec4(aPos, 0.0, 1.0);
}`;

const PILL_FRAG = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 outColor;

uniform vec2 uSize;
uniform float uTime;
uniform vec2 uPointer;
uniform float uHover;

float sdCapsule(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}

float hash21(vec2 p) {
  p = fract(p * vec2(127.1, 311.7));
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

float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.52;
  mat2 rot = mat2(0.80, -0.60, 0.60, 0.80);
  for (int i = 0; i < 4; i++) {
    v += a * vnoise(p);
    p = rot * p * 2.02 + vec2(1.7, 9.2);
    a *= 0.5;
  }
  return v;
}

void main() {
  vec2 uv = vec2(vUv.x, 1.0 - vUv.y);
  vec2 px = (uv - 0.5) * uSize;
  float r = uSize.y * 0.5;

  // Perfectly crisp capsule edge with smooth 1px antialiasing (no bumpy contour, no halo)
  float d = sdCapsule(px, uSize * 0.5, r);
  float alpha = 1.0 - smoothstep(-0.65, 0.65, d);
  if (alpha <= 0.002) discard;

  float t = uTime * 0.62;
  vec2 aspect = vec2(uSize.x / max(1.0, uSize.y), 1.0);
  vec2 p = (uv - 0.5) * aspect * 1.35;
  vec2 q = vec2(
    fbm(p + vec2(t * 0.22, -t * 0.15)),
    fbm(p + vec2(3.7, 1.4) + vec2(-t * 0.16, t * 0.19))
  );
  vec2 warped = p + (q - 0.5) * 1.35;
  float veil = fbm(warped * 1.45 + vec2(t * 0.10, -t * 0.08));

  // Sense silk palette: coral #FF5454 -> teal mist -> deep cobalt
  vec3 cobalt = vec3(0.16, 0.34, 0.86);
  vec3 teal = vec3(0.24, 0.64, 0.72);
  vec3 coral = vec3(0.98, 0.34, 0.42);
  vec3 mist = vec3(0.96, 0.94, 0.99);

  float flow = clamp(uv.x * 0.55 + (q.x - 0.5) * 0.75 + 0.15 * sin(t * 0.5), 0.0, 1.0);
  vec3 pigment = mix(coral, cobalt, smoothstep(0.15, 0.85, flow));
  pigment = mix(pigment, teal, smoothstep(0.55, 0.95, q.y) * 0.45);
  vec3 col = mix(pigment * 0.86, mix(pigment, mist, 0.42), smoothstep(0.22, 0.86, veil));

  vec2 delta = (uv - uPointer) * aspect;
  float glow = exp(-dot(delta, delta) * (1.4 - 0.35 * uHover));
  col = mix(col, mix(coral, mist, 0.55), glow * (0.22 + 0.18 * uHover));

  float grain = (hash21(gl_FragCoord.xy + fract(uTime) * 7.0) - 0.5) * 0.022;
  col = clamp(col + grain, 0.0, 1.0);

  outColor = vec4(col * alpha, alpha);
}`;

const LOGO_FRAG = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 outColor;

uniform vec2 uSize;
uniform float uTime;
uniform vec2 uPointer;
uniform float uHover;

float hash21(vec2 p) {
  p = fract(p * vec2(127.1, 311.7));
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

float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.52;
  mat2 rot = mat2(0.80, -0.60, 0.60, 0.80);
  for (int i = 0; i < 4; i++) {
    v += a * vnoise(p);
    p = rot * p * 2.02 + vec2(1.7, 9.2);
    a *= 0.5;
  }
  return v;
}

void main() {
  vec2 uv = vec2(vUv.x, 1.0 - vUv.y);
  float t = uTime * 0.7;
  vec2 aspect = vec2(uSize.x / max(1.0, uSize.y), 1.0);
  vec2 p = (uv - 0.5) * aspect * 1.5;

  vec2 q = vec2(
    fbm(p + vec2(t * 0.25, -t * 0.18)),
    fbm(p + vec2(4.1, 2.3) + vec2(-t * 0.20, t * 0.22))
  );
  float silk = fbm(p + (q - 0.5) * 1.3 + vec2(t * 0.12, -t * 0.10));

  // Signature Sense coral red #FF5454 with living rose & subtle cobalt silk shimmer
  vec3 coral = vec3(1.00, 0.33, 0.33);
  vec3 crimson = vec3(0.86, 0.16, 0.30);
  vec3 rose = vec3(1.00, 0.56, 0.62);
  vec3 cobalt = vec3(0.28, 0.44, 0.92);

  vec3 col = mix(crimson, coral, smoothstep(0.18, 0.78, silk));
  col = mix(col, rose, smoothstep(0.58, 0.92, q.x) * 0.45);
  col = mix(col, cobalt, smoothstep(0.68, 0.96, q.y) * (0.28 + 0.18 * uHover));

  vec2 delta = (uv - uPointer) * aspect;
  float spot = exp(-dot(delta, delta) * 2.2);
  col = mix(col, vec3(1.0, 0.82, 0.84), spot * (0.18 + 0.24 * uHover));

  outColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}`;

function mountShaderCanvas(target, fragSrc, className, options = {}) {
  if (!target || target.dataset.senseSilk === "1") return;
  target.dataset.senseSilk = "1";
  const idleStatic = Boolean(options.idleStatic);
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;

  const canvas = document.createElement("canvas");
  canvas.className = className;
  canvas.setAttribute("aria-hidden", "true");
  target.prepend(canvas);

  const gl = canvas.getContext("webgl2", {
    alpha: true,
    premultipliedAlpha: true,
    antialias: true,
    powerPreference: "high-performance",
  });
  if (!gl) {
    canvas.remove();
    delete target.dataset.senseSilk;
    return;
  }

  const compile = (type, src) => {
    const sh = gl.createShader(type);
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    return gl.getShaderParameter(sh, gl.COMPILE_STATUS) ? sh : null;
  };
  const vs = compile(gl.VERTEX_SHADER, VERT);
  const fs = compile(gl.FRAGMENT_SHADER, fragSrc);
  if (!vs || !fs) {
    canvas.remove();
    delete target.dataset.senseSilk;
    return;
  }
  const prog = gl.createProgram();
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    canvas.remove();
    delete target.dataset.senseSilk;
    return;
  }

  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, "aPos");
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  gl.useProgram(prog);

  const uSize = gl.getUniformLocation(prog, "uSize");
  const uTime = gl.getUniformLocation(prog, "uTime");
  const uPointer = gl.getUniformLocation(prog, "uPointer");
  const uHover = gl.getUniformLocation(prog, "uHover");

  let w = 0, h = 0;
  const resize = () => {
    const rect = target.getBoundingClientRect();
    const dpr = Math.min(2, devicePixelRatio || 1);
    w = Math.max(1, rect.width);
    h = Math.max(1, rect.height);
    const cw = Math.round(w * dpr);
    const ch = Math.round(h * dpr);
    if (canvas.width !== cw || canvas.height !== ch) {
      canvas.width = cw;
      canvas.height = ch;
    }
  };

  let px = 0.65, py = 0.5, tx = 0.65, ty = 0.5;
  let hover = 0, targetHover = 0;
  let rafId = 0;
  const start = performance.now();

  const renderAt = (elapsedSec) => {
    if (w <= 1 || h <= 1) resize();
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform2f(uSize, w, h);
    gl.uniform1f(uTime, elapsedSec);
    gl.uniform2f(uPointer, px, py);
    gl.uniform1f(uHover, hover);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  };

  const loop = (now) => {
    rafId = 0;
    if (!target.isConnected) return;
    px += (tx - px) * 0.12;
    py += (ty - py) * 0.12;
    hover += (targetHover - hover) * 0.1;
    renderAt((now - start) * 0.001);

    const settled = Math.abs(hover - targetHover) < 0.005 && Math.abs(px - tx) < 0.003 && Math.abs(py - ty) < 0.003;
    if (!reduced && (!idleStatic || targetHover > 0 || !settled)) {
      rafId = requestAnimationFrame(loop);
    }
  };

  const startLoop = () => {
    if (!rafId && !reduced) rafId = requestAnimationFrame(loop);
  };

  target.addEventListener("pointerenter", () => { targetHover = 1; startLoop(); });
  target.addEventListener("pointermove", (e) => {
    const r = target.getBoundingClientRect();
    tx = Math.max(0, Math.min(1, (e.clientX - r.left) / Math.max(1, r.width)));
    ty = Math.max(0, Math.min(1, (e.clientY - r.top) / Math.max(1, r.height)));
    startLoop();
  });
  target.addEventListener("pointerleave", () => { targetHover = 0; tx = 0.65; ty = 0.5; startLoop(); });

  new ResizeObserver(() => {
    resize();
    if (reduced || (idleStatic && !rafId)) renderAt(0.6);
  }).observe(target);

  resize();
  if (reduced || idleStatic) {
    renderAt(0.6);
  } else {
    startLoop();
  }
  target.dataset.shaderReady = "1";
}

export function attachSenseSilk(target, options = {}) {
  mountShaderCanvas(target, PILL_FRAG, "metal-ring-canvas", options);
}

export function attachWebGLLogoShader(target) {
  mountShaderCanvas(target, LOGO_FRAG, "webgl-shader-canvas", { idleStatic: false });
}

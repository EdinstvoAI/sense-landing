// Edinstvo Sense WebGL2 Silk Pill Shader — domain-warped coral/rose/cobalt silk with interactive pointer light
const VERT = `#version 300 es
in vec2 aPos;
out vec2 vUv;
void main() {
  vUv = aPos * 0.5 + 0.5;
  gl_Position = vec4(aPos, 0.0, 1.0);
}`;

const FRAG = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 outColor;

uniform vec2 uSize;
uniform float uRadius;
uniform float uTime;
uniform vec2 uPointer;
uniform float uHover;

float sdRoundRect(vec2 p, vec2 b, float r) {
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
  float d = sdRoundRect(px, uSize * 0.5, uRadius);
  float mask = 1.0 - smoothstep(-0.7, 0.7, d);
  if (mask <= 0.001) discard;

  float t = uTime * 0.55;
  vec2 aspect = vec2(uSize.x / max(1.0, uSize.y), 1.0);
  vec2 p = (uv - 0.5) * aspect * 1.45;

  // Domain-warped silk folds (Sense foundation aesthetic)
  vec2 q = vec2(
    fbm(p + vec2(t * 0.24, -t * 0.16)),
    fbm(p + vec2(4.1, 1.9) + vec2(-t * 0.18, t * 0.21))
  );
  vec2 r = p + (q - 0.5) * 1.25;
  float ridge = fbm(r * 1.55 + vec2(t * 0.12, -t * 0.09));
  float fold = 0.5 + 0.5 * sin(r.x * 2.6 + r.y * 3.4 + ridge * 4.4);
  float silk = smoothstep(0.14, 0.90, mix(ridge, fold, 0.55));

  // Sense palette: signature coral #FF5454 -> deep rose -> cobalt indigo silk
  vec3 coral = vec3(1.00, 0.33, 0.33);
  vec3 rose = vec3(0.88, 0.24, 0.44);
  vec3 cobalt = vec3(0.20, 0.40, 0.92);
  vec3 pearl = vec3(1.00, 0.91, 0.93);

  float flowMix = clamp(uv.x * 0.65 + (q.x - 0.5) * 0.65 + 0.15 * sin(t * 0.7), 0.0, 1.0);
  vec3 base = mix(coral, rose, smoothstep(0.0, 0.55, flowMix));
  base = mix(base, cobalt, smoothstep(0.45, 1.0, flowMix));

  vec3 col = mix(base * 0.82, mix(base, pearl, 0.38), silk);

  // Subtle top bevel & pearlescent silk sheen
  float topBevel = exp(-max(uv.y, 0.0) * 7.5);
  col += pearl * topBevel * 0.22;

  // Interactive cursor specular glow
  vec2 delta = (uv - uPointer) * aspect;
  float dist = length(delta);
  float spot = exp(-dist * dist * (1.8 - uHover * 0.45));
  col += mix(coral, pearl, 0.72) * spot * (0.28 + 0.26 * uHover);

  // Crisp inner silk hairline
  float rim = smoothstep(-2.4, -0.35, d);
  col += mix(pearl, vec3(0.74, 0.84, 1.0), uv.x) * rim * (0.34 + 0.18 * uHover);

  outColor = vec4(clamp(col, 0.0, 1.0) * mask, mask);
}`;

export function attachSenseSilk(target, options = {}) {
  if (!target || target.dataset.senseSilk === "1") return;
  target.dataset.senseSilk = "1";
  const idleStatic = Boolean(options.idleStatic);
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;

  const halo = document.createElement("span");
  halo.className = "metal-halo";
  halo.setAttribute("aria-hidden", "true");
  target.prepend(halo);

  const canvas = document.createElement("canvas");
  canvas.className = "metal-ring-canvas";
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
    return;
  }

  const compile = (type, src) => {
    const sh = gl.createShader(type);
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    return gl.getShaderParameter(sh, gl.COMPILE_STATUS) ? sh : null;
  };
  const vs = compile(gl.VERTEX_SHADER, VERT);
  const fs = compile(gl.FRAGMENT_SHADER, FRAG);
  if (!vs || !fs) {
    canvas.remove();
    return;
  }
  const prog = gl.createProgram();
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    canvas.remove();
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
  const uRadius = gl.getUniformLocation(prog, "uRadius");
  const uTime = gl.getUniformLocation(prog, "uTime");
  const uPointer = gl.getUniformLocation(prog, "uPointer");
  const uHover = gl.getUniformLocation(prog, "uHover");

  let w = 0, h = 0, radius = 12;
  const resize = () => {
    const rect = target.getBoundingClientRect();
    const dpr = Math.min(2, devicePixelRatio || 1);
    w = Math.max(1, rect.width);
    h = Math.max(1, rect.height);
    const br = parseFloat(getComputedStyle(target).borderTopLeftRadius) || 12;
    radius = Math.min(br, h * 0.5);
    const cw = Math.round(w * dpr);
    const ch = Math.round(h * dpr);
    if (canvas.width !== cw || canvas.height !== ch) {
      canvas.width = cw;
      canvas.height = ch;
    }
  };

  let px = 0.72, py = 0.5, tx = 0.72, ty = 0.5;
  let hover = 0, targetHover = 0;
  let rafId = 0;
  const start = performance.now();

  const renderAt = (elapsedSec) => {
    if (w <= 1 || h <= 1) resize();
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform2f(uSize, w, h);
    gl.uniform1f(uRadius, radius);
    gl.uniform1f(uTime, elapsedSec);
    gl.uniform2f(uPointer, px, py);
    gl.uniform1f(uHover, hover);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  };

  const loop = (now) => {
    rafId = 0;
    if (!target.isConnected) return;
    px += (tx - px) * 0.14;
    py += (ty - py) * 0.14;
    hover += (targetHover - hover) * 0.12;
    halo.style.setProperty("--hx", `${(px * 100).toFixed(1)}%`);
    halo.style.setProperty("--hy", `${(py * 100).toFixed(1)}%`);
    renderAt((now - start) * 0.001);

    const settled = Math.abs(hover - targetHover) < 0.005 && Math.abs(px - tx) < 0.003 && Math.abs(py - ty) < 0.003;
    if (!reduced && (!idleStatic || targetHover > 0 || !settled)) {
      rafId = requestAnimationFrame(loop);
    }
  };

  const startLoop = () => {
    if (!rafId && !reduced) rafId = requestAnimationFrame(loop);
  };

  target.addEventListener("pointerenter", () => {
    targetHover = 1;
    startLoop();
  });
  target.addEventListener("pointermove", (e) => {
    const r = target.getBoundingClientRect();
    tx = Math.max(0, Math.min(1, (e.clientX - r.left) / Math.max(1, r.width)));
    ty = Math.max(0, Math.min(1, (e.clientY - r.top) / Math.max(1, r.height)));
    startLoop();
  });
  target.addEventListener("pointerleave", () => {
    targetHover = 0;
    tx = 0.72;
    ty = 0.5;
    startLoop();
  });

  new ResizeObserver(() => {
    resize();
    if (reduced || (idleStatic && !rafId)) renderAt(0);
  }).observe(target);

  resize();
  if (reduced || idleStatic) {
    renderAt(0.4);
  } else {
    startLoop();
  }
}

// Seamless 60/120fps WebGL2 Sense Silk Wave Transition + ViewTransition theme & language switches
const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

const VERT = `#version 300 es
in vec2 aPos;
out vec2 vUv;
void main() {
  vUv = aPos * 0.5 + 0.5;
  gl_Position = vec4(aPos, 0.0, 1.0);
}`;

// Sense domain-warped coral + cobalt silk wave crest revealing /docs/
const FRAG = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 outColor;

uniform vec2 uRes;
uniform vec2 uOrigin;
uniform float uTime;
uniform float uRadius;
uniform float uEnergy;
uniform float uRimFade;
uniform vec3 uBackdrop;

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

vec3 sensePalette(float t) {
  float a = t * 6.2831853;
  vec3 coral = vec3(1.00, 0.33, 0.33);  // #FF5454
  vec3 cobalt = vec3(0.23, 0.42, 0.94); // #3B6CF0
  vec3 teal = vec3(0.32, 0.76, 0.74);   // watercolor mist
  float w1 = 0.5 + 0.5 * sin(a);
  float w2 = 0.5 + 0.5 * sin(a * 2.0 + 1.4);
  return mix(mix(coral, cobalt, w1), teal, w2 * 0.42);
}

float sparkles(vec2 px, float distBehind, float t) {
  if (distBehind < -6.0 || distBehind > 240.0) return 0.0;
  vec2 cellUv = px * 0.028;
  vec2 id = floor(cellUv);
  vec2 gv = fract(cellUv) - 0.5;
  float h = hash21(id);
  if (h < 0.70) return 0.0;
  vec2 jitter = vec2(hash21(id + 11.7) - 0.5, hash21(id + 29.3) - 0.5) * 0.58;
  float d = length(gv - jitter);
  float dotMask = smoothstep(0.045, 0.008, d);
  float twinkle = 0.5 + 0.5 * sin(t * 7.0 + h * 36.0);
  float env = smoothstep(-4.0, 22.0, distBehind) * (1.0 - smoothstep(90.0, 230.0, distBehind));
  return dotMask * twinkle * env;
}

void main() {
  vec2 px = vec2(vUv.x, 1.0 - vUv.y) * uRes;
  vec2 rel = px - uOrigin;

  vec2 shaped = vec2(rel.x * 0.95, rel.y);
  float dist = max(length(shaped), 0.001);
  float angle = atan(shaped.y, shaped.x);

  // Domain-warped silk swell along the expanding wave front
  vec2 uvNorm = px / max(uRes.x, uRes.y);
  float silkWarp = fbm(uvNorm * 3.4 + vec2(uTime * 0.45, -uTime * 0.35));
  float swell = 22.0 * (0.55 * sin(angle * 2.0 + uTime * 1.5) + 0.45 * (silkWarp - 0.5) * 2.4);
  float d = dist - (uRadius + swell);

  // Ahead of the wave: smooth silk-tinted landing veil; behind: live /docs/
  float pageCover = smoothstep(-46.0, 46.0, d);
  vec3 silkField = mix(uBackdrop, sensePalette(silkWarp + uTime * 0.14), 0.16 * uEnergy);

  // Luminous coral-to-cobalt silk crest with chromatic dispersion
  float hueT = fract(angle * 0.159155 + 0.5 + uTime * 0.18 + silkWarp * 0.25);
  vec3 bandCol = sensePalette(hueT);
  float coreNorm = (d + 4.0) * 0.046;
  float core = exp(-coreNorm * coreNorm);
  bandCol = mix(bandCol, vec3(1.0, 0.97, 0.99), core * 0.65);

  float aT = 1.0 - clamp(d / 130.0, 0.0, 1.0);
  float bT = 1.0 - clamp(-d / 260.0, 0.0, 1.0);
  float bandA = (d > 0.0 ? aT * aT * aT : bT * bT * bT) * 0.72 * uEnergy;

  vec3 rgb = silkField * pageCover;
  float alpha = pageCover;
  rgb = mix(rgb, bandCol, bandA) + bandCol * bandA * (1.0 - alpha);
  alpha = clamp(alpha + bandA * (1.0 - alpha), 0.0, 1.0);

  // Delicate sparkle particles trailing the silk crest
  float sp = sparkles(px, -d, uTime) * uEnergy;
  rgb += vec3(1.0, 0.96, 0.98) * sp * 0.85;
  alpha = clamp(alpha + sp * 0.75, 0.0, 1.0);

  // Soft Sense perimeter glow as the wave exits
  float edgeDist = min(min(px.x, uRes.x - px.x), min(px.y, uRes.y - px.y));
  if (edgeDist < 42.0 && uRimFade > 0.002) {
    float perim = fract((px.x + px.y) / (uRes.x + uRes.y) + uTime * 0.15);
    float rNorm = edgeDist * 0.068;
    float hNorm = edgeDist * 0.65;
    float rimA = exp(-rNorm * rNorm) * 0.52 * uRimFade;
    float hairA = exp(-hNorm * hNorm) * 0.78 * uRimFade;
    vec3 rimCol = sensePalette(perim + 0.2);
    rgb += rimCol * rimA + mix(rimCol, vec3(1.0), 0.82) * hairA;
    alpha = clamp(max(alpha, max(rimA, hairA)), 0.0, 1.0);
  }

  outColor = vec4(rgb, alpha);
}`;

function easeFluid(t) {
  const x = Math.max(0, Math.min(1, t));
  return x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2;
}

const prefetched = new Map();

export function prefetchDocs(href) {
  if (!href || prefetched.has(href)) return prefetched.get(href);
  const base = document.body.dataset.base ?? "";
  if (!document.head.querySelector(`link[rel="preload"][href="${base}/site.css"]`)) {
    const preload = document.createElement("link");
    preload.rel = "preload";
    preload.as = "style";
    preload.href = `${base}/site.css`;
    document.head.append(preload);
  }
  const p = (async () => {
    try {
      const res = await fetch(href, { headers: { Accept: "text/html" } });
      if (!res.ok) return null;
      const html = await res.text();
      const parsed = new DOMParser().parseFromString(html, "text/html");
      return parsed.querySelector("main") && parsed.querySelector(".sidebar") ? parsed : null;
    } catch {
      return null;
    }
  })();
  prefetched.set(href, p);
  return p;
}

export function warmPageCapture() {
  return Promise.resolve(null);
}

function parseRgb(cssColor) {
  const m = String(cssColor || "").match(/(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/);
  if (!m) return [1, 1, 1];
  return [Number(m[1]) / 255, Number(m[2]) / 255, Number(m[3]) / 255];
}

function createGL(canvas) {
  const gl = canvas.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: false, powerPreference: "high-performance" });
  if (!gl) return null;
  const compile = (type, src) => {
    const sh = gl.createShader(type);
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    return gl.getShaderParameter(sh, gl.COMPILE_STATUS) ? sh : null;
  };
  const vs = compile(gl.VERTEX_SHADER, VERT);
  const fs = compile(gl.FRAGMENT_SHADER, FRAG);
  if (!vs || !fs) return null;
  const prog = gl.createProgram();
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null;

  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, "aPos");
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  gl.useProgram(prog);

  const uni = (name) => gl.getUniformLocation(prog, name);
  return {
    gl,
    uRes: uni("uRes"),
    uOrigin: uni("uOrigin"),
    uTime: uni("uTime"),
    uRadius: uni("uRadius"),
    uEnergy: uni("uEnergy"),
    uRimFade: uni("uRimFade"),
    uBackdrop: uni("uBackdrop"),
  };
}

function mountOverlay() {
  const canvas = document.createElement("canvas");
  canvas.setAttribute("aria-hidden", "true");
  Object.assign(canvas.style, {
    position: "fixed",
    inset: "0",
    width: "100vw",
    height: "100dvh",
    zIndex: "99999",
    pointerEvents: "none",
  });
  document.documentElement.append(canvas);
  canvas.width = Math.round(innerWidth);
  canvas.height = Math.round(innerHeight);
  return canvas;
}

function loadStylesheet(href) {
  return new Promise((resolve) => {
    const existing = [...document.head.querySelectorAll('link[rel="stylesheet"]')].find((l) => l.getAttribute("href") === href);
    if (existing) { resolve(existing); return; }
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = href;
    link.onload = () => resolve(link);
    link.onerror = () => resolve(link);
    document.head.append(link);
  });
}

let inFlight = false;

export async function launchDocsWave(href, originX, originY, triggerEl) {
  if (inFlight) return;
  if (reduced()) {
    location.href = href;
    return;
  }
  inFlight = true;

  const ox = originX ?? innerWidth * 0.5;
  const oy = originY ?? innerHeight * 0.5;
  const base = document.body.dataset.base ?? "";
  const backdrop = parseRgb(getComputedStyle(document.body).backgroundColor);

  if (triggerEl) {
    triggerEl.style.transition = "transform 220ms cubic-bezier(.22,1,.36,1)";
    triggerEl.style.transform = "scale(0.96)";
  }

  const docsDoc = await prefetchDocs(href);
  if (!docsDoc) {
    inFlight = false;
    location.href = href;
    return;
  }

  const canvas = mountOverlay();
  const state = createGL(canvas);
  if (!state) {
    canvas.remove();
    inFlight = false;
    location.href = href;
    return;
  }

  const renderFrame = (timeSec, radius, energy, rimFade) => {
    const { gl } = state;
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform2f(state.uRes, innerWidth, innerHeight);
    gl.uniform2f(state.uOrigin, ox, oy);
    gl.uniform1f(state.uTime, timeSec);
    gl.uniform1f(state.uRadius, radius);
    gl.uniform1f(state.uEnergy, energy);
    gl.uniform1f(state.uRimFade, rimFade);
    gl.uniform3f(state.uBackdrop, backdrop[0], backdrop[1], backdrop[2]);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  };

  renderFrame(0, -80, 0.25, 0);

  await loadStylesheet(`${base}/site.css`);
  try {
    const savedTheme = localStorage.getItem("theme");
    document.documentElement.dataset.theme = savedTheme || "dark";
    document.documentElement.dataset.mode = document.documentElement.dataset.theme;
  } catch {
    document.documentElement.dataset.theme = "dark";
    document.documentElement.dataset.mode = "dark";
  }
  for (const link of document.head.querySelectorAll('link[rel="stylesheet"]')) {
    if (link.getAttribute("href")?.includes("landing.css")) link.remove();
  }
  for (const link of docsDoc.head.querySelectorAll('link[href*="fonts.googleapis.com"]')) {
    if (!document.head.querySelector(`link[href="${link.getAttribute("href")}"]`)) {
      document.head.append(document.importNode(link, true));
    }
  }
  document.title = docsDoc.title;
  document.body.className = docsDoc.body.className;
  for (const key of Object.keys(document.body.dataset)) delete document.body.dataset[key];
  for (const [key, val] of Object.entries(docsDoc.body.dataset)) document.body.dataset[key] = val;
  document.body.replaceChildren(...[...docsDoc.body.childNodes].map((n) => document.importNode(n, true)));
  history.pushState({ docScroll: 0 }, "", href);
  scrollTo({ top: 0, behavior: "instant" });

  const maxR = Math.hypot(Math.max(ox, innerWidth - ox), Math.max(oy, innerHeight - oy)) * 1.24;
  const start = performance.now();
  const travelMs = 1150;
  const totalMs = 1550;
  let booted = false;

  function frame(now) {
    const elapsed = now - start;
    const p = Math.min(1, elapsed / travelMs);
    const radius = -60 + (maxR + 60) * easeFluid(p);
    const rampIn = Math.min(1, elapsed / 150);
    const rampOut = 1 - Math.max(0, (elapsed - 950) / 550);
    const energy = rampIn * rampOut;
    const rimFade = Math.sin(Math.min(1, elapsed / totalMs) * Math.PI);

    renderFrame(elapsed * 0.0009, radius, Math.max(0, energy), Math.max(0, rimFade));

    if (!booted && elapsed >= travelMs - 140) {
      booted = true;
      import(`${base}/site.js?v=${Date.now()}`).catch(() => {});
      import(`${base}/chrome.js?v=${Date.now()}`).catch(() => {});
      import(`${base}/router.js?v=${Date.now()}`).catch(() => {});
    }

    if (elapsed < totalMs) {
      requestAnimationFrame(frame);
    } else {
      canvas.remove();
      inFlight = false;
    }
  }
  requestAnimationFrame(frame);
}

export function resumeDocsWave() {}

// Locked 120fps GPU circular wipe (exact same animation as edinstvo-glass-site)
function runCircularWipe(button, onSwap, duration = 600) {
  if (reduced() || !document.startViewTransition) {
    onSwap();
    return Promise.resolve();
  }
  const rect = button?.getBoundingClientRect();
  const ox = rect ? Math.round(rect.left + rect.width / 2) : innerWidth - 48;
  const oy = rect ? Math.round(rect.top + rect.height / 2) : 32;
  const maxR = Math.ceil(Math.hypot(Math.max(ox, innerWidth - ox), Math.max(oy, innerHeight - oy)));

  const transition = document.startViewTransition(() => {
    onSwap();
  });

  transition.ready.then(() => {
    document.documentElement.animate(
      {
        clipPath: [
          `circle(0px at ${ox}px ${oy}px)`,
          `circle(${maxR}px at ${ox}px ${oy}px)`,
        ],
      },
      {
        duration,
        easing: "cubic-bezier(.22, 1, .36, 1)",
        pseudoElement: "::view-transition-new(root)",
      },
    );
  }).catch(() => {});

  return transition.finished.catch(() => {});
}

export function toggleThemeWithWave(button, applyTheme) {
  runCircularWipe(button, () => {
    applyTheme();
    dispatchEvent(new Event("docs:theme"));
  }, 580);
}

let langInFlight = false;
export async function switchLanguageSmoothly(href, mode = "docs", button = null) {
  if (langInFlight) return;
  if (reduced()) {
    location.href = href;
    return;
  }
  langInFlight = true;

  try {
    const res = await fetch(href, { headers: { Accept: "text/html" } });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const doc = new DOMParser().parseFromString(await res.text(), "text/html");

    const applyLangDom = () => {
      document.documentElement.lang = doc.documentElement.lang;
      document.title = doc.title;
      history.pushState(history.state, "", href);

      if (mode === "landing") {
        for (const sel of [".rs-hero", ".rs-pillars", ".rs-open", ".rs-footer"]) {
          const cur = document.querySelector(sel);
          const nxt = doc.querySelector(sel);
          if (cur && nxt) {
            const clone = document.importNode(nxt, true);
            for (const el of [clone, ...clone.querySelectorAll(".anim-in")]) {
              el.classList?.remove("anim-in");
            }
            cur.replaceWith(clone);
          }
        }
        const curLang = document.querySelector(".rs-lang");
        const nxtLang = doc.querySelector(".rs-lang");
        if (curLang && nxtLang) {
          curLang.href = nxtLang.getAttribute("href");
          curLang.textContent = nxtLang.textContent;
        }
        import("./silk.js").then(({ attachSenseSilk }) => {
          attachSenseSilk(document.querySelector(".rs-cmd"));
        }).catch(() => {});
      } else {
        document.body.dataset.home = doc.body.dataset.home;
        for (const sel of ["main", ".toc", "footer.site"]) {
          const cur = document.querySelector(sel);
          const nxt = doc.querySelector(sel);
          if (cur && nxt) cur.replaceWith(document.importNode(nxt, true));
        }
        const curNav = document.querySelector(".sidebar nav");
        const nxtNav = doc.querySelector(".sidebar nav");
        if (curNav && nxtNav) {
          const indicator = curNav.querySelector(".nav-indicator");
          const groups = [...nxtNav.children].map((n) => document.importNode(n, true));
          curNav.replaceChildren(...(indicator ? [indicator, ...groups] : groups));
        }
        const curPill = document.querySelector(".sidebar-pill");
        const nxtPill = doc.querySelector(".sidebar-pill");
        if (curPill && nxtPill) curPill.replaceWith(document.importNode(nxtPill, true));
        const curLang = document.querySelector(".lang");
        const nxtLang = doc.querySelector(".lang");
        if (curLang && nxtLang) {
          curLang.href = nxtLang.getAttribute("href");
          curLang.textContent = nxtLang.textContent;
        }
        const curLogo = document.querySelector(".logo");
        const nxtLogo = doc.querySelector(".logo");
        if (curLogo && nxtLogo) curLogo.href = nxtLogo.getAttribute("href");
        const curVer = document.querySelector(".version");
        const nxtVer = doc.querySelector(".version");
        if (curVer && nxtVer) {
          curVer.href = nxtVer.getAttribute("href");
          curVer.title = nxtVer.title;
        }
        const curNavHeading = document.querySelector(".nav-heading span");
        const nxtNavHeading = doc.querySelector(".nav-heading span");
        if (curNavHeading && nxtNavHeading) curNavHeading.textContent = nxtNavHeading.textContent;
        const curSearch = document.querySelector(".search-open span");
        const nxtSearch = doc.querySelector(".search-open span");
        if (curSearch && nxtSearch) curSearch.textContent = nxtSearch.textContent;
        const curInput = document.querySelector("dialog.search input");
        const nxtInput = doc.querySelector("dialog.search input");
        if (curInput && nxtInput) curInput.placeholder = nxtInput.placeholder;
        const newMain = document.querySelector("main");
        if (newMain?.querySelector("[data-sense-stage]")) {
          const b = document.body.dataset.base ?? "";
          import(`${b}/sense-preview.js`).then((m) => m.mountSensePreviews?.(newMain)).catch(() => {});
        }
        dispatchEvent(new Event("docs:lang"));
        dispatchEvent(new Event("docs:route"));
      }
    };

    await runCircularWipe(button, applyLangDom, 620);
  } catch {
    location.href = href;
  } finally {
    langInFlight = false;
  }
}

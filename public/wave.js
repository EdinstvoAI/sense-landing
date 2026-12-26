// Smooth two-phase WebGL2 Sense Silk Transition (expand -> swap -> reveal) + 120fps ViewTransition theme/lang switches
const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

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

uniform vec2 uRes;
uniform vec2 uOrigin;
uniform float uTime;
uniform float uExpandR;  // expanding veil radius (phase 1)
uniform float uRevealR;  // inner dissolve radius (phase 2)
uniform float uOpacity;  // overall envelope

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
  vec2 px = vec2(vUv.x, 1.0 - vUv.y) * uRes;
  vec2 rel = px - uOrigin;
  float dist = max(length(rel), 0.001);
  float angle = atan(rel.y, rel.x);

  vec2 uvNorm = px / max(uRes.x, uRes.y);
  float t = uTime;

  // Domain-warped Sense silk field
  vec2 q = vec2(
    fbm(uvNorm * 2.8 + vec2(t * 0.35, -t * 0.25)),
    fbm(uvNorm * 2.8 + vec2(4.2, 1.9) + vec2(-t * 0.28, t * 0.32))
  );
  vec2 r = uvNorm * 2.6 + (q - 0.5) * 1.15;
  float ridge = fbm(r + vec2(t * 0.16, -t * 0.14));
  float fold = 0.5 + 0.5 * sin(r.y * 3.8 + ridge * 4.5);
  float silk = smoothstep(0.16, 0.90, mix(ridge, fold, 0.52));

  // Organic wave edge modulation
  float swell = 36.0 * (0.55 * sin(angle * 3.0 + t * 1.6) + 0.45 * (q.x - 0.5) * 2.2);

  // Outer expanding edge (covers landing) & inner revealing edge (uncovers docs)
  float outerMask = 1.0 - smoothstep(uExpandR - 72.0, uExpandR + 72.0, dist + swell);
  float innerHole = uRevealR > 0.0 ? (1.0 - smoothstep(uRevealR - 96.0, uRevealR + 96.0, dist - swell * 0.7)) : 0.0;
  float mask = clamp(outerMask * (1.0 - innerHole), 0.0, 1.0) * uOpacity;
  if (mask <= 0.002) discard;

  // Sense silk palette: deep indigo/cobalt -> watercolor teal -> coral #FF5454
  vec3 deepIndigo = vec3(0.07, 0.11, 0.26);
  vec3 cobalt = vec3(0.20, 0.40, 0.90);
  vec3 teal = vec3(0.26, 0.66, 0.72);
  vec3 coral = vec3(0.98, 0.34, 0.42);
  vec3 mist = vec3(0.97, 0.96, 1.00);

  vec3 col = mix(deepIndigo, cobalt, smoothstep(0.15, 0.75, silk));
  col = mix(col, teal, smoothstep(0.50, 0.95, q.y) * 0.45);
  col = mix(col, coral, smoothstep(0.55, 0.92, q.x) * 0.55);

  // Soft luminous crest along active wave front
  float frontDist = uRevealR > 0.0 ? abs(dist - swell * 0.7 - uRevealR) : abs(dist + swell - uExpandR);
  float crest = exp(-pow(frontDist * 0.018, 2.0));
  col = mix(col, mist, crest * 0.48);

  outColor = vec4(col * mask, mask);
}`;

function easeInOutCubic(t) {
  const x = Math.max(0, Math.min(1, t));
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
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
    uExpandR: uni("uExpandR"),
    uRevealR: uni("uRevealR"),
    uOpacity: uni("uOpacity"),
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
  const dpr = Math.min(1.5, devicePixelRatio || 1);
  canvas.width = Math.round(innerWidth * dpr);
  canvas.height = Math.round(innerHeight * dpr);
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

  if (triggerEl) {
    triggerEl.style.transition = "transform 180ms cubic-bezier(.22,1,.36,1)";
    triggerEl.style.transform = "scale(0.96)";
  }

  // Fetch docs & preload CSS in parallel while Phase 1 expands
  const docsPromise = prefetchDocs(href);
  const cssPromise = loadStylesheet(`${base}/site.css`);

  const canvas = mountOverlay();
  const state = createGL(canvas);
  if (!state) {
    canvas.remove();
    inFlight = false;
    location.href = href;
    return;
  }

  const maxR = Math.hypot(Math.max(ox, innerWidth - ox), Math.max(oy, innerHeight - oy)) + 160;
  const expandMs = 460;
  const revealMs = 560;
  const start = performance.now();

  const renderFrame = (timeSec, expandR, revealR, opacity) => {
    const { gl } = state;
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform2f(state.uRes, innerWidth, innerHeight);
    gl.uniform2f(state.uOrigin, ox, oy);
    gl.uniform1f(state.uTime, timeSec);
    gl.uniform1f(state.uExpandR, expandR);
    gl.uniform1f(state.uRevealR, revealR);
    gl.uniform1f(state.uOpacity, opacity);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  };

  let swapped = false;
  let revealStart = 0;
  let docsDoc = null;
  let cssReady = false;
  docsPromise.then((d) => { docsDoc = d; });
  cssPromise.then(() => { cssReady = true; });

  function swapToDocs() {
    swapped = true;
    try {
      const savedTheme = localStorage.getItem("docs_theme");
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

    import(`${base}/site.js?v=${Date.now()}`).catch(() => {});
    import(`${base}/chrome.js?v=${Date.now()}`).catch(() => {});
    import(`${base}/router.js?v=${Date.now()}`).catch(() => {});
  }

  function frame(now) {
    const elapsed = now - start;
    const t = elapsed * 0.0012;

    if (!swapped) {
      const p = Math.min(1, elapsed / expandMs);
      const expandR = easeInOutCubic(p) * maxR;
      renderFrame(t, expandR, -1, Math.min(1, p * 2.4));

      if (p >= 1) {
        if (docsDoc && cssReady) {
          swapToDocs();
          revealStart = now;
        } else if (elapsed > 2400) {
          canvas.remove();
          inFlight = false;
          location.href = href;
          return;
        }
      }
      requestAnimationFrame(frame);
      return;
    }

    const rElapsed = now - revealStart;
    const rp = Math.min(1, rElapsed / revealMs);
    const revealR = easeInOutCubic(rp) * maxR;
    const opacity = 1 - Math.max(0, (rp - 0.65) / 0.35);
    renderFrame(t, maxR + 200, revealR, opacity);

    if (rp < 1) {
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
        const curLang = document.querySelector("a[data-lang-switch]");
        const nxtLang = doc.querySelector("a[data-lang-switch]");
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

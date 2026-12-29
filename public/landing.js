import { attachSenseSilk, attachWebGLLogoShader } from "./silk.js";
import { launchDocsWave, prefetchDocs, toggleThemeWithWave, switchLanguageSmoothly } from "./wave.js";

// =========================================================================
// 1. SENSE ICON — BREATHING & CURSOR-PARALLAX CONCENTRIC RINGS
// =========================================================================
const iconEl = document.getElementById("mascot-icon");
if (iconEl) {
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const canvas = document.createElement("canvas");
  canvas.className = "mascot-canvas";
  canvas.width = 256;
  canvas.height = 256;
  iconEl.append(canvas);
  const ctx = canvas.getContext("2d");

  let targetX = 0, targetY = 0;
  let curX = 0, curY = 0;

  if (!reduced) {
    window.addEventListener("pointermove", (e) => {
      const rect = iconEl.getBoundingClientRect();
      const cx = rect.left + rect.width * 0.5;
      const cy = rect.top + rect.height * 0.5;
      const dx = (e.clientX - cx) / Math.max(1, window.innerWidth * 0.5);
      const dy = (e.clientY - cy) / Math.max(1, window.innerHeight * 0.5);
      targetX = Math.max(-1, Math.min(1, dx));
      targetY = Math.max(-1, Math.min(1, dy));
    }, { passive: true });
  }

  const rings = [
    { r: 89.5, parallax: 3.5, phase: 0.0 },
    { r: 58.0, parallax: 6.5, phase: 0.8 },
    { r: 32.0, parallax: 9.5, phase: 1.6 },
    { r: 21.0, parallax: 12.5, phase: 2.4 },
  ];

  const draw = (now) => {
    curX += (targetX - curX) * 0.1;
    curY += (targetY - curY) * 0.1;
    const t = now * 0.0014;
    const pulse = reduced ? 1 : 1 + 0.03 * Math.sin(t);

    ctx.clearRect(0, 0, 256, 256);
    ctx.fillStyle = "#f9f9f9";
    ctx.fillRect(0, 0, 256, 256);

    const orbR = 89.5;
    ctx.save();
    ctx.beginPath();
    ctx.arc(128, 128, orbR, 0, Math.PI * 2);
    ctx.clip();

    // Base soft coral-pink sphere with luminous rim (1-to-1 with Figma Frame 2)
    const cx = 128 + curX * 8;
    const cy = 128 + curY * 8;
    const grad = ctx.createRadialGradient(cx, cy, 4, 128, 128, orbR);
    grad.addColorStop(0, "rgba(255, 84, 84, 0.56)");
    grad.addColorStop(0.32, "rgba(255, 84, 84, 0.34)");
    grad.addColorStop(0.68, "rgba(255, 84, 84, 0.15)");
    grad.addColorStop(0.88, "rgba(255, 84, 84, 0.24)");
    grad.addColorStop(1, "rgba(255, 84, 84, 0.46)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);

    // Soft blurred inner breathing core
    ctx.filter = "blur(14px)";
    for (const ring of rings.slice(1)) {
      const rPulse = reduced ? 1 : 1 + 0.05 * Math.sin(t + ring.phase);
      ctx.beginPath();
      ctx.arc(128 + curX * ring.parallax, 128 + curY * ring.parallax, ring.r * rPulse * pulse, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(255, 84, 84, 0.24)";
      ctx.fill();
    }
    ctx.filter = "none";
    ctx.restore();

    if (!reduced) requestAnimationFrame(draw);
  };
  requestAnimationFrame(draw);
}

// =========================================================================
// 2. WEBGL2 SENSE SILK SHADERS ON COMMAND PILL & WEBGL LOGO
// =========================================================================
const cmdBtn = document.querySelector(".rs-cmd");
if (cmdBtn) attachSenseSilk(cmdBtn);
const webglLogo = document.querySelector(".rs-webgl");
if (webglLogo) attachWebGLLogoShader(webglLogo);

// =========================================================================
// 3. COPY COMMAND BUTTON + WEBGL2 SILK WAVE TO DOCS + THEME & LANG SWITCH
// =========================================================================
let copyTimer;
document.addEventListener("click", (e) => {
  const btn = e.target.closest(".rs-cmd");
  if (btn) {
    const cmd = btn.dataset.cmd || "git clone https://github.com/EdinstvoAI/sense.git";
    navigator.clipboard?.writeText(cmd).catch(() => {});
    btn.classList.add("copied");
    clearTimeout(copyTimer);
    copyTimer = setTimeout(() => btn.classList.remove("copied"), 1800);
    return;
  }

  const docsLink = e.target.closest("a[data-docs-wave]");
  if (docsLink && e.button === 0 && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
    e.preventDefault();
    const rect = docsLink.getBoundingClientRect();
    const ox = e.clientX || (rect.left + rect.width * 0.5);
    const oy = e.clientY || (rect.top + rect.height * 0.5);
    launchDocsWave(docsLink.href, ox, oy, docsLink);
    return;
  }

  const langLink = e.target.closest("a[data-lang-switch]");
  if (langLink && e.button === 0 && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
    e.preventDefault();
    switchLanguageSmoothly(langLink.href, "landing", langLink);
    return;
  }

  const themeBtn = e.target.closest(".rs-theme");
  if (themeBtn) {
    const root = document.documentElement;
    const isDark = root.dataset.theme === "dark" || root.dataset.mode === "dark";
    const next = isDark ? "light" : "dark";
    toggleThemeWithWave(themeBtn, () => {
      root.dataset.theme = next;
      root.dataset.mode = next;
      try { localStorage.setItem("sense_theme", next); } catch {}
    });
  }
});

// Prefetch /docs/ right away so clicking Documentation fires the WebGL2 silk wave with zero latency
const docsLink = document.querySelector("a[data-docs-wave]");
if (docsLink) {
  prefetchDocs(docsLink.href);
  docsLink.addEventListener("pointerenter", () => prefetchDocs(docsLink.href), { passive: true });
}

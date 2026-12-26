const reduced = matchMedia("(prefers-reduced-motion: reduce)");

function paintScene(canvas) {
  const dark = (document.documentElement.dataset.theme || document.documentElement.dataset.mode) !== "light";
  const width = canvas.width = Math.max(1, innerWidth);
  const height = canvas.height = Math.max(1, innerHeight);
  const context = canvas.getContext("2d");
  if (!context) return;
  context.fillStyle = dark ? "#0c0c0e" : "#ffffff";
  context.fillRect(0, 0, width, height);
  const blobs = dark
    ? [
      [width * .18, 120, 340, "rgba(255, 84, 84, .11)"],
      [width * .84, 180, 360, "rgba(59, 108, 240, .12)"],
      [width * .56, height * .84, 420, "rgba(255, 108, 132, .06)"],
    ]
    : [
      [width * .18, 120, 340, "rgba(255, 84, 84, .08)"],
      [width * .84, 180, 360, "rgba(59, 108, 240, .09)"],
      [width * .56, height * .84, 420, "rgba(59, 108, 240, .05)"],
    ];
  for (const [x, y, radius, color] of blobs) {
    const gradient = context.createRadialGradient(x, y, 0, x, y, radius);
    gradient.addColorStop(0, color);
    gradient.addColorStop(1, "transparent");
    context.fillStyle = gradient;
    context.fillRect(0, 0, width, height);
  }
}

const scene = document.getElementById("site-scene");
if (scene) {
  paintScene(scene);
  let resizeTimer;
  addEventListener("resize", () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => paintScene(scene), 120);
  });
  addEventListener("docs:theme", () => paintScene(scene));
}

const sidebar = document.querySelector(".sidebar");
const nav = sidebar?.querySelector("nav");
const indicator = nav?.querySelector(".nav-indicator");

function placeIndicator(instant = false) {
  if (!sidebar || !nav || !indicator) return;
  const active = nav.querySelector('a[aria-current="page"]');
  if (!active || active.offsetHeight === 0) {
    indicator.style.opacity = "0";
    return;
  }
  const navRect = nav.getBoundingClientRect();
  const activeRect = active.getBoundingClientRect();
  const top = activeRect.top - navRect.top + nav.scrollTop;
  if (instant || reduced.matches) indicator.style.transition = "none";
  indicator.style.height = `${activeRect.height}px`;
  indicator.style.transform = `translate3d(0, ${top}px, 0)`;
  indicator.style.opacity = "1";
  sidebar.dataset.glassReady = "1";
  if (instant || reduced.matches) {
    indicator.getBoundingClientRect();
    indicator.style.transition = "";
  }
}

if (indicator) {
  placeIndicator(true);
  addEventListener("docs:route", () => requestAnimationFrame(() => placeIndicator(false)));
  addEventListener("docs:lang", () => requestAnimationFrame(() => placeIndicator(true)));
  addEventListener("resize", () => placeIndicator(true));
}

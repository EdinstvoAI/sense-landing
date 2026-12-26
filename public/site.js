import { resumeDocsWave, toggleThemeWithWave, switchLanguageSmoothly } from "./wave.js";
import { attachSenseSilk } from "./silk.js";

resumeDocsWave();

const versionChip = document.querySelector(".version");
if (versionChip) attachSenseSilk(versionChip, { idleStatic: true });

const root = document.documentElement;
const media = matchMedia("(prefers-color-scheme: dark)");
const getHome = () => document.body.dataset.home;
const isRussian = () => root.lang === "ru";

const systemTheme = () => media.matches ? "dark" : "light";
const savedTheme = () => {
  try { return localStorage.getItem("sense_theme"); } catch { return null; }
};
const activeTheme = () => root.dataset.theme ?? savedTheme() ?? "light";
const setTheme = (theme) => {
  root.dataset.theme = theme;
  root.dataset.mode = theme;
  try { localStorage.setItem("sense_theme", theme); } catch {}
};

document.querySelector(".theme")?.addEventListener("click", (event) => {
  const next = activeTheme() === "dark" ? "light" : "dark";
  toggleThemeWithWave(event.currentTarget, () => setTheme(next));
});

document.addEventListener("click", (event) => {
  const lang = event.target.closest("a.lang");
  if (!lang || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  switchLanguageSmoothly(lang.href, "docs", lang);
});

media.addEventListener("change", () => {
  if (!savedTheme()) setTheme(systemTheme());
});

const drawer = document.querySelector(".sidebar");
const menu = document.querySelector(".menu");
const scrim = document.querySelector(".scrim");
const setMenu = (open) => {
  document.body.classList.toggle("menu-open", open);
  menu?.setAttribute("aria-expanded", String(open));
  if (scrim) scrim.hidden = !open;
};
menu?.addEventListener("click", () => setMenu(!document.body.classList.contains("menu-open")));
document.querySelector(".nav-close")?.addEventListener("click", () => setMenu(false));
scrim?.addEventListener("click", () => setMenu(false));
drawer?.addEventListener("click", (event) => { if (event.target.closest("a")) setMenu(false); });
addEventListener("keydown", (event) => { if (event.key === "Escape") setMenu(false); });
addEventListener("docs:close-menu", () => setMenu(false));

const dialog = document.querySelector("dialog.search");
const input = dialog?.querySelector("input");
const results = dialog?.querySelector(".results");
const shortcut = document.querySelector(".search-open kbd");
if (shortcut && !/Mac|iPhone|iPad/.test(navigator.platform)) shortcut.textContent = "Ctrl K";

let index = [];
let loadedHome = "";
let selected = 0;

async function loadIndex() {
  const home = getHome();
  if (index.length && loadedHome === home) return index;
  try {
    index = await fetch(`${home}/search.json`).then((r) => r.json());
    loadedHome = home;
  } catch { index = []; }
  return index;
}

const score = (entry, words) => words.reduce((total, word) => {
  if (entry.title.toLowerCase().includes(word)) return total + 5;
  if (entry.headings.some((h) => h.toLowerCase().includes(word))) return total + 3;
  if (entry.text.toLowerCase().includes(word)) return total + 1;
  return -1e6;
}, 0);

const excerpt = (text, word) => {
  const i = word ? text.toLowerCase().indexOf(word) : 0;
  const from = Math.max(0, i - 36);
  return `${from > 0 ? "…" : ""}${text.slice(from, from + 120)}${from + 120 < text.length ? "…" : ""}`;
};

function renderResults(query) {
  if (!results) return;
  const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const matches = words.length
    ? index.map((entry) => [score(entry, words), entry]).filter(([n]) => n > 0).sort((a, b) => b[0] - a[0]).map(([, e]) => e)
    : index;
  selected = 0;
  results.replaceChildren(...matches.map((entry, i) => {
    const item = document.createElement("li");
    const link = document.createElement("a");
    link.href = entry.url;
    if (i === 0) link.className = "selected";
    const head = document.createElement("div");
    head.className = "result-head";
    const title = document.createElement("strong");
    title.textContent = entry.title;
    const section = document.createElement("span");
    section.textContent = entry.section;
    head.append(title, section);
    const body = document.createElement("p");
    body.textContent = excerpt(entry.text, words[0]);
    link.append(head, body);
    item.append(link);
    return item;
  }));
  if (!matches.length) {
    const empty = document.createElement("li");
    empty.className = "empty";
    empty.textContent = isRussian() ? `Ничего не найдено по запросу «${query}»` : `No results for “${query}”`;
    results.append(empty);
  }
}

async function openSearch() {
  if (!dialog) return;
  setMenu(false);
  await loadIndex();
  dialog.showModal();
  input.value = "";
  renderResults("");
  input.focus();
}

document.querySelector(".search-open")?.addEventListener("click", openSearch);
dialog?.addEventListener("click", (event) => { if (event.target === dialog) dialog.close(); });
input?.addEventListener("input", () => renderResults(input.value));
input?.addEventListener("keydown", (event) => {
  const links = [...results.querySelectorAll("a")];
  if (!links.length) return;
  if (event.key === "ArrowDown" || event.key === "ArrowUp") {
    event.preventDefault();
    selected = (selected + (event.key === "ArrowDown" ? 1 : links.length - 1)) % links.length;
    links.forEach((link, i) => link.classList.toggle("selected", i === selected));
    links[selected].scrollIntoView({ block: "nearest" });
  } else if (event.key === "Enter") {
    event.preventDefault();
    links[selected].click();
    dialog.close();
  }
});

addEventListener("keydown", (event) => {
  if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
    event.preventDefault();
    dialog?.open ? dialog.close() : openSearch();
  }
  if (event.key === "/" && !dialog?.open && !/INPUT|TEXTAREA/.test(document.activeElement?.tagName ?? "")) {
    event.preventDefault();
    openSearch();
  }
});

const copyText = (text) => navigator.clipboard?.writeText(text).catch(() => {});

document.addEventListener("click", (event) => {
  const button = event.target.closest(".copy");
  if (!button) return;
  copyText(button.nextElementSibling?.textContent ?? "");
  button.dataset.copied = "";
  const label = button.textContent;
  button.textContent = isRussian() ? "Скопировано" : "Copied";
  setTimeout(() => { delete button.dataset.copied; button.textContent = label; }, 1400);
});

document.addEventListener("click", (event) => {
  const button = event.target.closest(".copy-page");
  if (!button) return;
  const article = document.querySelector("main article");
  if (!article) return;
  const lines = [document.querySelector("main h1")?.textContent.trim() ?? "", ""];
  for (const node of article.children) {
    if (node.classList.contains("sense-stage") || node.classList.contains("start")) continue;
    lines.push(node.innerText.trim(), "");
  }
  copyText(lines.join("\n").replace(/\n{3,}/g, "\n\n").trim());
  const text = button.querySelector("span");
  const previous = text?.textContent;
  button.dataset.copied = "";
  if (text) text.textContent = isRussian() ? "Скопировано" : "Copied";
  setTimeout(() => { delete button.dataset.copied; if (text && previous) text.textContent = previous; }, 1400);
});

let observer;
function watchToc() {
  observer?.disconnect();
  const tocLinks = [...document.querySelectorAll(".toc a[href^='#']")];
  if (!tocLinks.length) return;
  const map = new Map(tocLinks.map((link) => [link.getAttribute("href").slice(1), link]));
  const headings = [...map.keys()].map((id) => document.getElementById(id)).filter(Boolean);
  const activate = (id) => tocLinks.forEach((link) => link.classList.toggle("here", link.getAttribute("href") === `#${id}`));
  observer = new IntersectionObserver((entries) => {
    const visible = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
    if (visible.length) activate(visible[0].target.id);
  }, { rootMargin: "-72px 0px -70% 0px", threshold: 0 });
  headings.forEach((h) => observer.observe(h));
  if (headings[0]) activate(headings[0].id);
}

watchToc();
addEventListener("docs:route", watchToc);
addEventListener("docs:lang", () => { index = []; watchToc(); });

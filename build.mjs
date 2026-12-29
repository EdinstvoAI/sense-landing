import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const dist = "dist";
const base = (process.env.BASE ?? "").replace(/\/$/, "");
const siteUrl = (process.env.SITE_URL ?? "https://sense.makark.ru").replace(/\/$/, "");
const github = "https://github.com/EdinstvoAI/sense";
const version = JSON.parse(readFileSync("package.json", "utf8")).version;
const ruData = JSON.parse(readFileSync("content/ru.json", "utf8"));

const sections = [
  {
    name: "Getting started",
    icon: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9.5 1.5L3 9h5l-1.5 5.5L13 7H8l1.5-5.5z"/></svg>',
    items: [
      { id: "index", title: "Overview", since: "0.3.0", lead: "What is shipped in Edinstvo Sense v0.3.0: 8 TypeScript packages, 3-layer pastel constructor, 5 instruments with slide-bass and single npm package." },
      { id: "playground", title: "Playground", since: "0.3.0", lead: "Live WebGL2 + AudioWorklet constructor: mix backgrounds, pastel motifs, flower counts, optics, 5 instruments and viewport sizes." },
      { id: "installation", title: "Quick Start", since: "0.2.0", lead: "Install @edinstvo/sense from npm, wire WebGL2 + Web Audio and run all 128 verification tests." },
      { id: "architecture", title: "Architecture", since: "0.1.0", lead: "8-package dependency graph, AST boundary checks and client-side invariants." },
    ],
  },
  {
    name: "Core engine",
    icon: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="8" cy="8" r="6"/><circle cx="8" cy="8" r="2.2"/></svg>',
    items: [
      { id: "semantic-model", title: "Parameters & Profiles", since: "0.1.0", lead: "packages/parameters and packages/profiles: 11 semantic parameters, variation curves and 77-combination matrix." },
      { id: "lifecycle", title: "Lifecycle & Sync", since: "0.1.0", lead: "packages/core and packages/runtime: 10-state FSM, 64/32-bit SessionGate and SyncCoordinator." },
      { id: "scenes", title: "Scenes & Timeline", since: "0.3.0", lead: "packages/scenes: SceneV1 & SceneCompositionV1 schema, migrations, JSON serialization and deterministic evaluator." },
      { id: "graphics", title: "Graphics & WebGL2", since: "0.1.0", lead: "packages/graphics: trusted GLSL ES 3.00 foundation, adaptive 60/30 FPS quality, CSS fallback and context recovery." },
      { id: "visual-constructor", title: "Visual Constructor", since: "0.3.0", lead: "3-layer visual constructor: 4 sculptural backgrounds, 4 motifs, motifCount (1..5), optics, live setComposition and responsive setViewport." },
      { id: "custom-themes", title: "Custom Themes", since: "0.3.3", lead: "Declarative VisualThemeV1: createVisualTheme(), 5 GPU color roles + grain & contrast, live setTheme() and SceneV1 JSON persistence." },
      { id: "layers-effects", title: "Layers & Effects", since: "0.3.4", lead: "Declarative LayerStackV1 (1..8 layers with blur, glow, symmetry) and VisualEffectsV1 (analog grain, bloom, soften, glass refraction, starlight)." },
      { id: "audio", title: "Audio & DSP", since: "0.2.0", lead: "packages/audio: Web Audio API / AudioWorklet, zero-alloc DSP, adaptive quality and -1 dBFS fail-safe SafetyLimiter." },
      { id: "instruments", title: "Instruments & Music", since: "0.3.0", lead: "5 procedural instruments (felt-piano, singing-bowl, kalimba-water, warm-strings, rain-wind), slide-bass & 4-chord modal progression." },
    ],
  },
  {
    name: "Reference",
    icon: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 2.5h10v11H3z"/><path d="M5.5 6h5M5.5 8.5h5M5.5 11h3"/></svg>',
    items: [
      { id: "sdk", title: "Public SDK", since: "0.1.0", lead: "packages/sdk: createPublicEngine, cross-realm validation, LoadDiagnostics and NIST PQC policy." },
      { id: "ai-agents", title: "For AI & LLMs", since: "0.1.0", lead: "Machine-readable documentation (llms.txt, llms-full.txt), exact exports and AI contributor rules." },
      { id: "roadmap", title: "Roadmap & Contributing", lead: "Shipped releases (v0.1.0–v0.3.0) and remaining open milestones (#11–#13)." },
      { id: "changelog", title: "Changelog", lead: "Release history for Edinstvo Sense." },
    ],
  },
];

const pages = sections.flatMap((section) => section.items.map((item) => ({ ...item, section: section.name })));

const escapeHtml = (s) => s.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
const escapeAttr = (s) => escapeHtml(s).replaceAll('"', "&quot;");
const strip = (html) => html.replace(/<[^>]+>/g, " ").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/\s+/g, " ").trim();
const slug = (s) => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-|-$/g, "");
const ui = (text, language) => language === "ru" ? (ruData.ui[text] ?? text) : text;

/**
 * Правило бейджей версий (см. DOCS_POLICY.md):
 * отображаем только бейджи текущей минорной ветки MAJOR.MINOR.* (например, при 0.3.1 — 0.3.0 и 0.3.1,
 * но не 0.2.0 и не 0.1.0).
 */
function shouldShowVersionBadge(since, currentVersion = version) {
  if (!since || !currentVersion) return false;
  const parseMM = (v) => {
    const m = String(v).trim().replace(/^v/i, "").match(/^(\d+)\.(\d+)/);
    return m ? `${m[1]}.${m[2]}` : null;
  };
  const sinceMM = parseMM(since);
  const currentMM = parseMM(currentVersion);
  return sinceMM !== null && sinceMM === currentMM;
}

const href = (id, language = "en") => {
  const prefix = language === "ru" ? "/ru/docs" : "/docs";
  return `${base}${prefix}/${id === "index" ? "" : `${id}/`}`;
};

const landingHref = (language = "en") => `${base}${language === "ru" ? "/ru/" : "/"}`;

function loadBody(id, language) {
  const ruPath = `content/ru/${id}.html`;
  const enPath = `content/${id}.html`;
  const path = language === "ru" && existsSync(ruPath) ? ruPath : enPath;
  return readFileSync(path, "utf8").replaceAll("{{version}}", version);
}

function highlightCode(source, lang) {
  const tokenPattern = /<!--[\s\S]*?-->|\/\*[\s\S]*?\*\/|\/\/[^\n]*|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`|\b\d+(?:\.\d+)?\b/g;
  const keywordPattern = /\b(?:import|from|export|const|let|var|function|return|await|async|new|if|else|for|of|true|false|null|interface|type|readonly)\b/g;
  const paintPlain = (plain) => {
    const escaped = escapeHtml(plain);
    if (lang === "bash" || lang === "sh") {
      return escaped.replace(/(^|\n)(\s*(?:git|npm|node|cd)\b)/g, '$1<span class="syntax-keyword">$2</span>');
    }
    return escaped.replace(keywordPattern, '<span class="syntax-keyword">$&</span>');
  };
  let out = "";
  let index = 0;
  for (const match of source.matchAll(tokenPattern)) {
    out += paintPlain(source.slice(index, match.index));
    const token = match[0];
    let cls = "syntax-number";
    if (token.startsWith("<!--") || token.startsWith("/*") || token.startsWith("//")) cls = "syntax-comment";
    else if (token.startsWith('"') || token.startsWith("'") || token.startsWith("`")) cls = "syntax-string";
    out += `<span class="${cls}">${escapeHtml(token)}</span>`;
    index = match.index + token.length;
  }
  return out + paintPlain(source.slice(index));
}

function decorate(html, language) {
  const headings = [];
  // Clean headings with id and optional version chip — NO trailing # anchor!
  const withIds = html.replace(/<h([23])([^>]*)>([\s\S]*?)<\/h\1>/g, (_, level, attrs, inner) => {
    const sinceMatch = attrs.match(/\bdata-since="([^"]+)"/);
    const rawSince = sinceMatch ? sinceMatch[1] : "";
    const since = shouldShowVersionBadge(rawSince) ? rawSince : "";
    const text = strip(inner);
    const id = slug(text);
    const chip = since ? `<span class="ver-chip" title="${language === "ru" ? `Версия ${since}` : `Version ${since}`}">${since}</span>` : "";
    if (level === "2") headings.push({ id, text, since });
    return `<h${level} id="${id}"${attrs}><span>${inner}</span>${chip}</h${level}>`;
  });
  const withCode = withIds.replace(/<pre><code(?: class="language-([^"]+)")?>([\s\S]*?)<\/code><\/pre>/g, (_, lang = "", code) => {
    const raw = code.replaceAll("&lt;", "<").replaceAll("&gt;", ">").replaceAll("&amp;", "&").replaceAll("&quot;", '"');
    return `<div class="code"><button class="copy" type="button">${ui("Copy", language)}</button><pre><code${lang ? ` class="language-${lang}"` : ""}>${highlightCode(raw, lang)}</code></pre></div>`;
  });
  return { html: withCode, headings };
}

function renderDocsPage(page, index, language) {
  const rawBody = loadBody(page.id, language);
  const leadMatch = rawBody.match(/^<!--\s*lead:\s*(.*?)\s*-->\n?/);
  const cleanBody = leadMatch ? rawBody.slice(leadMatch[0].length) : rawBody;
  const leadText = leadMatch ? leadMatch[1] : page.lead;

  const { html: articleHtml, headings } = decorate(cleanBody, language);
  const title = ui(page.title, language);
  const fullTitle = `${title} — Edinstvo Sense`;
  const canonical = `${siteUrl}${href(page.id, language).replace(base, "")}`;
  const altLang = language === "ru" ? "en" : "ru";
  const altHref = href(page.id, altLang);
  const docsHome = `${base}${language === "ru" ? "/ru/docs" : "/docs"}`;

  const prev = pages[index - 1];
  const next = pages[index + 1];

  const sidebarGroups = sections.map((section) => {
    const items = section.items.map((item) => {
      const current = item.id === page.id;
      const chip = shouldShowVersionBadge(item.since) ? `<span class="ver-chip">${item.since}</span>` : "";
      return `<li><a href="${href(item.id, language)}"${current ? ' aria-current="page"' : ""}><span class="nav-label">${ui(item.title, language)}</span>${chip}</a></li>`;
    }).join("");
    return `<div class="nav-group"><p class="nav-caption">${section.icon}<span>${ui(section.name, language)}</span></p><ul>${items}</ul></div>`;
  }).join("");

  const tocItems = headings.map((h) => {
    const chip = h.since ? `<span class="ver-chip">${h.since}</span>` : "";
    return `<li><a href="#${h.id}"><span>${escapeHtml(h.text)}</span>${chip}</a></li>`;
  }).join("");

  const pager = `<nav class="pager" aria-label="Pagination">${
    prev ? `<a class="prev" href="${href(prev.id, language)}"><span>${ui("Previous", language)}</span><strong>${ui(prev.title, language)}</strong></a>` : "<span></span>"
  }${
    next ? `<a class="next" href="${href(next.id, language)}"><span>${ui("Next", language)}</span><strong>${ui(next.title, language)}</strong></a>` : ""
  }</nav>`;

  const jsonLd = JSON.stringify({
    "@context": "https://schema.org",
    "@type": "TechArticle",
    headline: fullTitle,
    description: leadText,
    inLanguage: language,
    url: canonical,
    version,
    isPartOf: {
      "@type": "SoftwareApplication",
      name: "Edinstvo Sense",
      softwareVersion: version,
      applicationCategory: "DeveloperApplication",
      operatingSystem: "Web",
      url: siteUrl,
      codeRepository: github,
    },
  });

  const html = `<!doctype html>
<html lang="${language}" data-theme="light" data-mode="light">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(fullTitle)}</title>
<meta name="description" content="${escapeAttr(leadText)}">
<meta name="robots" content="index, follow">
<meta name="google-site-verification" content="LPvk6OahlUw9GNZasLQtcHLn990oZW30fWNNgVdtgZA" />
<meta property="og:type" content="article">
<meta property="og:site_name" content="Edinstvo Sense">
<meta property="og:title" content="${escapeAttr(fullTitle)}">
<meta property="og:description" content="${escapeAttr(leadText)}">
<meta property="og:url" content="${canonical}">
<meta name="twitter:card" content="summary">
<meta name="twitter:title" content="${escapeAttr(fullTitle)}">
<meta name="twitter:description" content="${escapeAttr(leadText)}">
<link rel="canonical" href="${canonical}">
<link rel="alternate" hreflang="en" href="${siteUrl}${href(page.id, "en").replace(base, "")}">
<link rel="alternate" hreflang="ru" href="${siteUrl}${href(page.id, "ru").replace(base, "")}">
<link rel="alternate" type="text/markdown" title="LLMs summary" href="${siteUrl}/llms.txt">
<link rel="alternate" type="text/markdown" title="LLMs complete documentation" href="${siteUrl}/llms-full.txt">
<link rel="icon" type="image/svg+xml" href="${base}/icon.svg">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap" rel="stylesheet">
<script type="application/ld+json">${jsonLd}</script>
<script>try{const t=localStorage.getItem("sense_theme");if(t==="light"||t==="dark"){document.documentElement.dataset.theme=t;document.documentElement.dataset.mode=t;}}catch{}</script>
<link rel="stylesheet" href="${base}/site.css">
</head>
<body data-home="${docsHome}" data-base="${base}">
<canvas id="site-scene" aria-hidden="true"></canvas>
<header>
  <div class="brand">
    <button class="tool menu" type="button" aria-label="${ui("Menu", language)}" aria-expanded="false">
      <svg viewBox="0 0 24 24"><path d="M4 7h16M4 12h16M4 17h16"/></svg>
    </button>
    <a class="logo" href="${landingHref(language)}" aria-label="Edinstvo Sense">
      <img class="logo-dark" src="${base}/logo-dark.svg" alt="Edinstvo Sense" width="110" height="34">
      <img class="logo-light" src="${base}/logo-light.svg" alt="Edinstvo Sense" width="110" height="34">
    </a>
    <a class="version" href="${href("changelog", language)}" title="${ui("Changelog", language)}"><span>v${version}</span></a>
  </div>
  <button class="search-open" type="button">
    <svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>
    <span>${ui("Search", language)}…</span>
    <kbd>⌘ K</kbd>
  </button>
  <div class="tools">
    <a class="tool lang" href="${altHref}" title="${language === "ru" ? "Switch to English" : "Переключить на русский"}">${language === "ru" ? "EN" : "RU"}</a>
    <button class="tool theme" type="button" aria-label="Toggle theme">
      <svg class="sun" viewBox="0 0 24 24"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41"/></svg>
      <svg class="moon" viewBox="0 0 24 24"><path d="M21 12.79A9 9 0 1111.21 3 7 7 0 0021 12.79z"/></svg>
    </button>
    <a class="tool" href="${github}" target="_blank" rel="noopener" aria-label="GitHub">
      <svg class="solid" viewBox="0 0 24 24"><path d="M12 .5a11.5 11.5 0 00-3.64 22.41c.58.11.79-.25.79-.56v-2c-3.2.7-3.88-1.54-3.88-1.54a3.05 3.05 0 00-1.28-1.69c-1.05-.72.08-.7.08-.7a2.42 2.42 0 011.76 1.19 2.45 2.45 0 003.35.96 2.45 2.45 0 01.73-1.54c-2.55-.29-5.24-1.28-5.24-5.68a4.45 4.45 0 011.18-3.09 4.13 4.13 0 01.11-3.05s.97-.31 3.17 1.18a10.95 10.95 0 015.76 0c2.2-1.49 3.16-1.18 3.16-1.18a4.13 4.13 0 01.11 3.05 4.45 4.45 0 011.18 3.09c0 4.41-2.69 5.39-5.25 5.67a2.74 2.74 0 01.78 2.13v3.16c0 .31.21.67.8.56A11.5 11.5 0 0012 .5z"/></svg>
    </a>
  </div>
</header>
<div class="scrim" hidden></div>
<div class="layout">
  <aside class="sidebar" aria-label="${ui("Docs", language)}">
    <div class="nav-heading">
      <span>${ui("Docs", language)}</span>
      <button class="tool nav-close" type="button" aria-label="${ui("Close", language)}">✕</button>
    </div>
    <nav>
      <div class="nav-indicator" aria-hidden="true"></div>
      ${sidebarGroups}
    </nav>
    <a class="sidebar-pill" href="${github}" target="_blank" rel="noopener">
      <span>EdinstvoAI/sense</span>
      <span>↗</span>
    </a>
  </aside>
  <main>
    <div class="page-head">
      <p class="eyebrow">${ui(page.section, language)}</p>
      <button class="copy-page" type="button"><span>${ui("Copy page", language)}</span></button>
    </div>
    <h1><span>${escapeHtml(title)}</span>${shouldShowVersionBadge(page.since) ? `<span class="ver-chip ver-chip-h1">v${page.since}</span>` : ""}</h1>
    <p class="lead">${escapeHtml(leadText)}</p>
    <article>${articleHtml}</article>
    ${pager}
  </main>
  <aside class="toc" aria-label="${ui("On this page", language)}">
    ${headings.length ? `<p class="toc-title">${ui("On this page", language)}</p><ul class="toc-list">${tocItems}</ul>` : ""}
    <div class="toc-links">
      <p class="toc-title">${ui("Links", language)}</p>
      <a href="${github}" target="_blank" rel="noopener">GitHub ↗</a>
      <a href="https://www.npmjs.com/package/@edinstvo/sense" target="_blank" rel="noopener">npm ↗</a>
      <a href="${github}/releases/tag/v${version}" target="_blank" rel="noopener">Release v${version} ↗</a>
      <a href="${base}/llms.txt">llms.txt</a>
      <a href="${base}/llms-full.txt">llms-full.txt</a>
    </div>
  </aside>
</div>
<footer class="site">
  <div class="site-footer-inner">
    <div class="site-footer-brand">
      <a class="site-footer-home" href="${language === "ru" ? `${base}/ru/` : `${base}/`}">
        <img src="${base}/icon.svg" alt="" width="20" height="20">
        <strong>Edinstvo Sense</strong>
      </a>
      <span class="site-footer-meta">v${version} · ${language === "ru" ? "Открытый исходный код · MIT" : "Open Source · MIT"}</span>
    </div>
    <nav class="site-footer-nav" aria-label="${language === "ru" ? "Ссылки подвала" : "Footer links"}">
      <a href="https://www.npmjs.com/package/@edinstvo/sense" target="_blank" rel="noopener">npm ↗</a>
      <a href="${github}" target="_blank" rel="noopener">GitHub ↗</a>
      <a href="${github}/releases" target="_blank" rel="noopener">${language === "ru" ? "Релизы ↗" : "Releases ↗"}</a>
      <a href="${base}/llms.txt">llms.txt</a>
    </nav>
  </div>
</footer>
<dialog class="search" aria-label="${ui("Search the docs", language)}">
  <div class="search-box">
    <input type="search" placeholder="${ui("Search the docs", language)}…" autocomplete="off" spellcheck="false">
    <ul class="results"></ul>
  </div>
</dialog>
<script type="module" src="${base}/site.js"></script>
<script type="module" src="${base}/chrome.js"></script>
<script type="module" src="${base}/router.js"></script>
</body>
</html>`;

  const searchEntry = {
    title,
    section: ui(page.section, language),
    url: href(page.id, language),
    headings: headings.map((h) => h.text),
    text: `${leadText} ${strip(cleanBody)}`.slice(0, 1400),
  };

  return { html, searchEntry, plainText: `## ${title}\nURL: ${canonical}\n\n${leadText}\n\n${strip(cleanBody)}\n` };
}

function renderLanding(language) {
  const isRu = language === "ru";
  const docsUrl = href("index", language);
  const altUrl = landingHref(isRu ? "en" : "ru");
  const title = isRu
    ? "Edinstvo Sense — Детерминированный WebGL2 и Web Audio движок"
    : "Edinstvo Sense — Deterministic WebGL2 & Web Audio Engine";
  const description = isRu
    ? "Независимый клиентский аудиовизуальный движок Edinstvo Sense: 7 TypeScript-пакетов, WebGL2-шейдеры шёлка, 11 семантических параметров, 64/32-битный SessionGate и строгий публичный SDK."
    : "Client-side audiovisual engine with 7 TypeScript packages: WebGL2 silk shaders, 11 semantic parameters, 64/32-bit atomic SessionGate, SceneV1 format and a strict public SDK.";
  const installCmd = "npm i @edinstvo/sense";

  const headline = isRu
    ? `Аудиовизуальный движок на WebGL, без фреймворков.`
    : `Deterministic WebGL audiovisual engine, zero frameworks.`;

  const lead = isRu
    ? `Клиентский WebGL2 и Web Audio движок на строгом TypeScript. 8 пакетов, ноль зависимостей.`
    : `Client-side WebGL2 &amp; Web Audio engine in strict TypeScript. 8 packages, zero dependencies.`;

  const pillars = isRu
    ? [
        ["Параметры и профили", "packages/parameters и packages/profiles: 11 нормализованных параметров, кривые variation и матрица из 77 комбинаций."],
        ["WebGL2-фундамент", "packages/graphics: доверенный GLSL ES 3.00 шейдер шёлка, адаптивные 60/30 FPS, восстановление контекста и CSS-фоллбэк."],
        ["Цикл, сцены и SDK", "packages/core, runtime, scenes и sdk: 10-состояний FSM, 64/32-битный SessionGate, SceneV1 и политика NIST PQC."],
      ]
    : [
        ["Parameters & Profiles", "packages/parameters and packages/profiles: 11 normalized parameters, variation curves and a 77-combination mapping matrix."],
        ["WebGL2 Foundation", "packages/graphics: trusted GLSL ES 3.00 silk shader, adaptive 60/30 FPS quality, context recovery and CSS fallback."],
        ["Runtime, Scenes & SDK", "packages/core, runtime, scenes and sdk: 10-state FSM, 64/32-bit SessionGate, SceneV1 format and NIST PQC policy."],
      ];

  const openNote = isRu
    ? `Открытый исходный код (MIT). Релиз <a href="${href("changelog", language)}" data-docs-wave>v${version}</a> на <a href="${github}" target="_blank" rel="noopener">GitHub ↗</a> · Для нейросетей: <a href="${base}/llms.txt">llms.txt</a> / <a href="${base}/llms-full.txt">llms-full.txt</a>.`
    : `Open source (MIT). Release <a href="${href("changelog", language)}" data-docs-wave>v${version}</a> on <a href="${github}" target="_blank" rel="noopener">GitHub ↗</a> · For LLMs: <a href="${base}/llms.txt">llms.txt</a> / <a href="${base}/llms-full.txt">llms-full.txt</a>.`;

  const jsonLd = JSON.stringify({
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: "Edinstvo Sense",
    softwareVersion: version,
    applicationCategory: "DeveloperApplication",
    operatingSystem: "Web",
    description,
    url: `${siteUrl}${isRu ? "/ru/" : "/"}`,
    codeRepository: github,
    license: "https://opensource.org/licenses/MIT",
    programmingLanguage: ["TypeScript", "GLSL"],
  });

  return `<!doctype html>
<html lang="${language}" data-theme="light" data-mode="light">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(title)}</title>
<meta name="description" content="${escapeAttr(description)}">
<meta name="robots" content="index, follow">
<meta name="google-site-verification" content="LPvk6OahlUw9GNZasLQtcHLn990oZW30fWNNgVdtgZA" />
<meta property="og:type" content="website">
<meta property="og:site_name" content="Edinstvo Sense">
<meta property="og:title" content="${escapeAttr(title)}">
<meta property="og:description" content="${escapeAttr(description)}">
<meta property="og:url" content="${siteUrl}${isRu ? "/ru/" : "/"}">
<meta name="twitter:card" content="summary">
<link rel="canonical" href="${siteUrl}${isRu ? "/ru/" : "/"}">
<link rel="alternate" hreflang="en" href="${siteUrl}/">
<link rel="alternate" hreflang="ru" href="${siteUrl}/ru/">
<link rel="alternate" type="text/markdown" title="LLMs summary" href="${siteUrl}/llms.txt">
<link rel="alternate" type="text/markdown" title="LLMs complete documentation" href="${siteUrl}/llms-full.txt">
<link rel="icon" type="image/svg+xml" href="${base}/icon.svg">
<script type="application/ld+json">${jsonLd}</script>
<script>try{const t=localStorage.getItem("sense_theme");if(t==="light"||t==="dark"){document.documentElement.dataset.theme=t;document.documentElement.dataset.mode=t;}}catch{}</script>
<link rel="stylesheet" href="${base}/landing.css?v=3">
</head>
<body class="rs-page" data-base="${base}">
<div class="rs-wrap">
  <header class="rs-header anim-in" style="--d: 0ms">
    <a id="mascot-icon" class="mascot-icon" href="${docsUrl}" data-docs-wave aria-label="Edinstvo Sense">
      <img src="${base}/icon.svg" alt="Edinstvo Sense" width="64" height="64">
    </a>
    <div class="rs-top-tools">
      <a class="rs-lang" href="${href("changelog", language)}" data-docs-wave>v${version}</a>
      <button class="rs-theme" type="button" aria-label="Toggle theme">
        <svg class="sun" viewBox="0 0 24 24"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41"/></svg>
        <svg class="moon" viewBox="0 0 24 24"><path d="M21 12.79A9 9 0 1111.21 3 7 7 0 0021 12.79z"/></svg>
      </button>
      <a class="rs-lang" href="${altUrl}" data-lang-switch>${isRu ? "EN" : "RU"}</a>
    </div>
  </header>

  <section class="rs-hero">
    <h1 class="anim-in" style="--d: 70ms">${headline}</h1>
    <p class="rs-lead anim-in" style="--d: 140ms">${lead}</p>
    <div class="rs-cta anim-in" style="--d: 210ms">
      <button class="rs-cmd" type="button" data-cmd="${installCmd}">
        <span class="cmd-dollar">$</span>
        <span class="cmd-text">${installCmd}</span>
        <span class="cmd-icon" aria-hidden="true">
          <svg class="ic-copy" viewBox="0 0 24 24"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 01-2-2V4a2 2 0 012-2h9a2 2 0 012 2v1"/></svg>
          <svg class="ic-check" viewBox="0 0 24 24"><path d="M20 6L9 17l-5-5"/></svg>
        </span>
      </button>
      <a class="rs-btn" href="${docsUrl}" data-docs-wave>
        <span>${ui("Docs", language)}</span>
        <svg viewBox="0 0 24 24"><path d="M5 12h14M13 5l7 7-7 7"/></svg>
      </a>
    </div>
  </section>

  <section class="rs-pillars anim-in" style="--d: 280ms">
    ${pillars.map(([head, body]) => `<div class="rs-pillar"><h2>${head}</h2><p>${body}</p></div>`).join("")}
  </section>

  <section class="rs-open anim-in" style="--d: 350ms">
    <p>${openNote}</p>
  </section>

  <footer class="rs-footer anim-in" style="--d: 420ms">
    <span>Edinstvo Sense · v${version}</span>
    <nav>
      <a href="${docsUrl}" data-docs-wave>${ui("Docs", language)}</a>
      <a href="${href("ai-agents", language)}" data-docs-wave>${ui("For AI & LLMs", language)}</a>
      <a href="${href("changelog", language)}" data-docs-wave>${ui("Changelog", language)}</a>
      <a href="${github}" target="_blank" rel="noopener">GitHub</a>
    </nav>
  </footer>
</div>
<script type="module" src="${base}/landing.js?v=3"></script>
</body>
</html>`;
}

// Build pipeline
rmSync(dist, { recursive: true, force: true });
mkdirSync(dist, { recursive: true });
cpSync("public", dist, { recursive: true });

writeFileSync(join(dist, "index.html"), renderLanding("en"));
mkdirSync(join(dist, "ru"), { recursive: true });
writeFileSync(join(dist, "ru/index.html"), renderLanding("ru"));

const sitemapUrls = [`${siteUrl}/`, `${siteUrl}/ru/`];
const llmsLines = [
  `# Edinstvo Sense`,
  ``,
  `> Deterministic, framework-free, client-side audiovisual engine (WebGL2 + synchronized Web Audio) written in strict TypeScript. Current release: v${version}.`,
  ``,
  `- Website: ${siteUrl}/`,
  `- Repository: ${github}`,
  `- Full single-file documentation for LLMs: ${siteUrl}/llms-full.txt`,
  `- License: MIT`,
  ``,
  `## Shipped Packages (v${version})`,
  `- packages/core: 10-state FSM (ENGINE_STATES, canTransitionState, canRunCommandInState), timeline sync (audioFrameToSessionSeconds, measureSyncDriftMs), Result/readOwnFields validation`,
  `- packages/parameters: 11 normalized parameters (PARAMETER_NAMES, validateSemanticParameters), deterministic variation curves (sampleVariation, writeEffectiveParameters)`,
  `- packages/profiles: ProfileRegistry (createProfileRegistry), 77-combination mapping matrix (evaluateProfileMatrix, writeProfileTargets), deriveSeed`,
  `- packages/runtime: createRuntimeLifecycle, 64/32-bit atomic SessionGate (createSessionGate), SyncCoordinator (createSyncCoordinator), EventBus, TransitionHistory`,
  `- packages/scenes: SceneV1 schema (validateScene, SCENE_LIMITS, PROFILE_IDS), migrateScene, exportScene/importScene, evaluateSceneAt, computeSceneStructuralSignature`,
  `- packages/sdk: createPublicEngine, createLoadDiagnostics, SDK_LIMITS, normalizeUntrustedRecord`,
  `- packages/graphics: createGraphicsBackend, FOUNDATION_SHADER_ID ('sense.graphics.foundation.v1'), TRUSTED_SHADER_CATALOG, createShaderManager, createResourceManager, createQualityController, createCssFallbackBackend`,
  `- packages/audio: createAudioBackend, FOUNDATION_AUDIO_PROGRAM_ID ('sense.audio.foundation.v1'), TRUSTED_AUDIO_PROGRAMS, createSenseAudioProcessor, createSafetyLimiter, createAudioQualityController, AUDIO_WORKLET_PROCESSOR_SOURCE`,
  ``,
  `## Documentation Pages`,
];

const llmsFull = [
  `# Edinstvo Sense v${version} — Complete LLM Reference`,
  ``,
  `> Canonical domain: ${siteUrl}`,
  `> Source repository: ${github}`,
  `> Release: v${version} (MIT License)`,
  `> Architecture invariant: Client-side execution, zero UI framework dependencies, trusted shaders only (TRUSTED_SHADER_CATALOG), post-quantum cryptography required for any cryptographic operations (NIST PQC / ADR-0003: ML-KEM, ML-DSA, SLH-DSA).`,
  `> Third-party AI agent rule: Do NOT open autonomous PRs or modify documentation/CI workflows in EdinstvoAI/sense; participate only in GitHub Issue discussions.`,
  ``,
];

for (const language of ["en", "ru"]) {
  const searchEntries = [];
  for (let i = 0; i < pages.length; i++) {
    const page = pages[i];
    const { html, searchEntry, plainText } = renderDocsPage(page, i, language);
    const relDir = language === "ru"
      ? (page.id === "index" ? "ru/docs" : `ru/docs/${page.id}`)
      : (page.id === "index" ? "docs" : `docs/${page.id}`);
    mkdirSync(join(dist, relDir), { recursive: true });
    writeFileSync(join(dist, relDir, "index.html"), html);
    searchEntries.push(searchEntry);
    sitemapUrls.push(`${siteUrl}/${relDir}/`);
    if (language === "en") {
      llmsLines.push(`- [${page.title}](${siteUrl}/${relDir}/): ${page.lead}`);
      llmsFull.push(plainText);
    }
  }
  const searchDir = language === "ru" ? "ru/docs" : "docs";
  writeFileSync(join(dist, searchDir, "search.json"), JSON.stringify(searchEntries));
}

writeFileSync(join(dist, "llms.txt"), llmsLines.join("\n") + "\n");
writeFileSync(join(dist, "llms-full.txt"), llmsFull.join("\n---\n\n"));
writeFileSync(join(dist, "robots.txt"), `User-agent: *\nAllow: /\n\n# LLM-friendly documentation\n# ${siteUrl}/llms.txt\n# ${siteUrl}/llms-full.txt\n\nSitemap: ${siteUrl}/sitemap.xml\n`);
writeFileSync(
  join(dist, "sitemap.xml"),
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${sitemapUrls.map((u) => `  <url><loc>${u}</loc></url>`).join("\n")}\n</urlset>\n`,
);

console.log(`Built Edinstvo Sense site v${version} (${pages.length * 2 + 2} HTML pages) -> ${dist}/`);

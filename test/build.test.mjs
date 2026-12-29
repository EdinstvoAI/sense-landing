import assert from "node:assert/strict";
import { readFileSync, readdirSync, existsSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import { test } from "node:test";
import { execFileSync } from "node:child_process";

test("все разделы v0.1.0 доступны на EN и RU, без #-якорей и проиндексированы в search.json", () => {
  for (const language of ["en", "ru"]) {
    const prefix = language === "ru" ? "ru/docs" : "docs";
    const search = JSON.parse(readFileSync(`dist/${prefix}/search.json`, "utf8"));
    for (const topic of ["playground", "installation", "architecture", "semantic-model", "lifecycle", "scenes", "graphics", "visual-constructor", "audio", "instruments", "sdk", "ai-agents", "roadmap", "changelog"]) {
      const html = readFileSync(`dist/${prefix}/${topic}/index.html`, "utf8");
      assert.ok(html.includes(`<html lang="${language}"`), `${prefix}/${topic}: lang mismatch`);
      assert.ok(search.some((entry) => entry.url.endsWith(`/${topic}/`)), `${prefix}/${topic}: missing from search.json`);
      assert.ok(!html.includes('class="anchor"'), `${prefix}/${topic}: unexpected # anchor`);
      assert.ok(html.includes('application/ld+json'), `${prefix}/${topic}: missing JSON-LD`);
      assert.ok(html.includes('llms-full.txt'), `${prefix}/${topic}: missing llms-full.txt link`);
    }
    const pkgVersion = JSON.parse(readFileSync("package.json", "utf8")).version;
    const landing = readFileSync(language === "ru" ? "dist/ru/index.html" : "dist/index.html", "utf8");
    assert.ok(landing.includes(`v${pkgVersion}`), `${language} landing missing version chip`);
    assert.ok(landing.includes("data-docs-wave"), `${language} landing missing WebGL2 wave trigger`);
    assert.ok(landing.includes('data-theme="light"'), `${language} landing should default to light white background`);

    // Правило DOCS_POLICY.md: на минорной ветке 0.3.* отображаются только бейджи 0.3.*, а 0.1.0/0.2.0 скрыты.
    const docsOverview = readFileSync(`dist/${prefix}/index.html`, "utf8");
    assert.ok(docsOverview.includes('class="ver-chip">0.3.0</span>'), `${prefix}: missing 0.3.0 sidebar chip`);
    assert.ok(!docsOverview.includes('class="ver-chip">0.1.0</span>'), `${prefix}: stale 0.1.0 chip should be hidden`);
    assert.ok(!docsOverview.includes('class="ver-chip">0.2.0</span>'), `${prefix}: stale 0.2.0 chip should be hidden`);
  }
});

test("все внутренние ссылки и ассеты в dist/ существуют", () => {
  const walk = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap((entry) => entry.isDirectory() ? walk(join(dir, entry.name)) : [join(dir, entry.name)]);
  const root = resolve("dist");
  for (const file of walk("dist").filter((file) => file.endsWith(".html"))) {
    const html = readFileSync(file, "utf8");
    const page = new URL(file.replace(/^dist/, ""), "https://sense.makark.ru");
    for (const [, reference] of html.matchAll(/<(?:a|script|link|img|source)\b[^>]*?\b(?:href|src)="([^"<>]+)"/g)) {
      const url = new URL(reference.replaceAll("&amp;", "&"), page);
      if (url.origin !== page.origin) continue;
      let target = join(root, decodeURIComponent(url.pathname));
      if (existsSync(target) && statSync(target).isDirectory()) target = join(target, "index.html");
      assert.ok(existsSync(target), `${file}: сломанная ссылка ${reference}`);
    }
  }
});

test("llms.txt и llms-full.txt содержат все 7 реальных пакетов и ключевые API v0.1.0", () => {
  const summary = readFileSync("dist/llms.txt", "utf8");
  const full = readFileSync("dist/llms-full.txt", "utf8");
  for (const pkg of ["packages/core", "packages/parameters", "packages/profiles", "packages/runtime", "packages/scenes", "packages/sdk", "packages/graphics"]) {
    assert.ok(summary.includes(pkg), `llms.txt missing ${pkg}`);
  }
  for (const token of ["createPublicEngine", "SceneV1", "createSessionGate", "FOUNDATION_SHADER_ID", "TRUSTED_SHADER_CATALOG", "validateSemanticParameters", "NIST PQC"]) {
    assert.ok(full.includes(token), `llms-full.txt missing ${token}`);
  }
});

test("клиентские JS-скрипты проходят синтаксическую проверку node --check", () => {
  for (const script of ["public/silk.js", "public/wave.js", "public/landing.js", "public/site.js", "public/chrome.js", "public/router.js", "public/sense-preview.js"]) {
    execFileSync(process.execPath, ["--check", script]);
  }
});

test("каждая страница документации имеет полный сайдбар и ровно один активный пункт", () => {
  for (const prefix of ["docs", "ru/docs"]) {
    for (const topic of ["", "graphics/", "sdk/", "ai-agents/", "changelog/"]) {
      const html = readFileSync(`dist/${prefix}/${topic}index.html`, "utf8");
      const sidebar = html.match(/<aside class="sidebar"[^>]*>([\s\S]*?)<\/aside>/)[1];
      for (const target of ["installation", "architecture", "semantic-model", "lifecycle", "scenes", "graphics", "sdk", "ai-agents", "changelog"]) {
        assert.ok(sidebar.includes(`/${target}/`), `${prefix}/${topic}: missing ${target} in sidebar`);
      }
      assert.equal((sidebar.match(/aria-current="page"/g) ?? []).length, 1);
      assert.ok(html.includes('class="version"'));
      assert.ok(html.includes('class="ver-chip"'));
    }
  }
});

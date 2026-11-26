// Собирает пакет для GitHub Pages заказчика из готового dist/.
// Отличия от обычной сборки:
//  - пути к ассетам становятся относительными, поэтому страница работает
//    и в корне домена, и в подпапке <user>.github.io/<repo>/;
//  - canonical/og:url/og:image пересчитываются под реальный адрес сайта;
//  - добавляется .nojekyll, иначе GitHub Pages игнорирует папку _astro и т.п.
//
// Запуск: node scripts/bundle-pages.mjs --site-url https://user.github.io/repo/

import { cp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const DIST = path.join(ROOT, "dist");
const OUT = path.join(ROOT, "deploy", "github-pages");

const args = process.argv.slice(2);
const siteArgIndex = args.indexOf("--site-url");
const siteUrlRaw = siteArgIndex >= 0 ? args[siteArgIndex + 1] : process.env.SITE_URL;
const siteUrl = (siteUrlRaw || "https://moya-skazka.ru").replace(/\/+$/, "");

if (!existsSync(path.join(DIST, "index.html"))) {
  console.error("нет dist/index.html — сначала выполни: npm run build");
  process.exit(1);
}

await rm(OUT, { recursive: true, force: true });
await mkdir(OUT, { recursive: true });
await cp(DIST, OUT, { recursive: true });

const indexPath = path.join(OUT, "index.html");
let html = await readFile(indexPath, "utf8");

// абсолютные пути внутри страницы -> относительные (работает в любой подпапке)
html = html
  .replace(/(\s(?:href|src)=")\/(?!\/)/g, "$1") // href="/fonts/.. -> href="fonts/..
  .replace(/url\(\s*(["']?)\/(?!\/)/g, "url($1"); // url("/fonts/.. -> url("fonts/..

// адрес сайта в метаданных: canonical, og:url, og:image
const before = html;
const siteHost = "https://moya-skazka.ru";
html = html.replaceAll(siteHost, siteUrl);
if (!before.includes(siteHost)) {
  console.warn(`внимание: адрес ${siteHost} в dist не найден — проверь site в astro.config.mjs`);
}

await writeFile(indexPath, html, "utf8");
await writeFile(path.join(OUT, ".nojekyll"), "");

const leftover = html.match(/(?:href|src)="\/(?!\/)[^"]*"/g);
console.log(`пакет: ${OUT}`);
console.log(`адрес сайта: ${siteUrl}`);
console.log(`файлов в пакете: ${(await readdirCount(OUT))}`);
if (leftover) {
  console.warn("остались абсолютные пути:", [...new Set(leftover)].join(", "));
}

async function readdirCount(dir) {
  const { readdir } = await import("node:fs/promises");
  let count = 0;
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      count += await readdirCount(path.join(dir, entry.name));
    } else {
      count += 1;
    }
  }
  return count;
}

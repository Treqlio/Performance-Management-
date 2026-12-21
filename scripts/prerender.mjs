#!/usr/bin/env node
// Last step of `npm run build`, for each public page's built HTML in dist/:
//
// 1. Prerender: writes the page's markup into <div id="root"></div>, so the
//    content is in the HTML itself (view-source) and paints before any JS.
// 2. Inline CSS: copies the site stylesheet into a <style> in <head>, so
//    first paint doesn't wait for a separate CSS request. The original
//    <link> is kept with media="print": it doesn't block rendering, but it
//    tells Vite's chunk preloader the stylesheet is already on the page
//    (otherwise loading a lazy chunk re-injects it and re-fetches fonts).
// 3. CSP: adds the SHA-256 of every inline <style> to style-src in the
//    Content-Security-Policy(-Report-Only) header in dist/_headers, so the
//    policy can allow exactly these styles instead of 'unsafe-inline'.
//
// Fails the build (exit 1) rather than shipping a broken page if any page
// throws, renders (nearly) empty, has no <h1>, still contains React
// streaming output, or if a placeholder/stylesheet/CSP header isn't found
// exactly where expected.
import { createHash } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";

const DIST = resolve("dist");
const ROOT_PLACEHOLDER = '<div id="root"></div>';
const MIN_MARKUP_LENGTH = 1000;
const STYLESHEET_LINK =
  /<link rel="stylesheet" crossorigin href="(\/assets\/[^"]+\.css)">/g;
const CSP_STYLE_SRC =
  /^(\s*Content-Security-Policy(?:-Report-Only)?:.*?style-src 'self')/m;

const fail = (message) => {
  console.error(`prerender: ${message}`);
  process.exit(1);
};
const sha256 = (text) =>
  `'sha256-${createHash("sha256").update(text, "utf8").digest("base64")}'`;

let entry;
try {
  entry = await import(pathToFileURL(resolve("dist-ssr/entry-server.js")).href);
} catch (error) {
  fail(`could not load dist-ssr/entry-server.js: ${error?.stack ?? error}`);
}

const inlineStyleHashes = new Set();

for (const file of Object.keys(entry.pages)) {
  let markup;
  try {
    markup = await entry.render(file);
  } catch (error) {
    fail(`${file} threw while rendering:\n${error?.stack ?? error}`);
  }
  if (!markup || markup.length < MIN_MARKUP_LENGTH)
    fail(
      `${file} rendered ${markup?.length ?? 0} characters; expected a full page`
    );
  if (!markup.includes("<h1")) fail(`${file} rendered without an <h1>`);
  // React's streaming leftovers (a Suspense boundary that didn't resolve
  // in time): hidden segments, swap scripts and fallback markers.
  if (/id="S:\d|\$R[BCVSX]\b|<!--\$[!?]-->/.test(markup))
    fail(`${file} contains unresolved Suspense/streaming output`);

  const path = resolve(DIST, file);
  let html = await readFile(path, "utf8");

  const occurrences = html.split(ROOT_PLACEHOLDER).length - 1;
  if (occurrences !== 1)
    fail(
      `${file}: expected exactly one ${ROOT_PLACEHOLDER}, found ${occurrences}`
    );
  html = html.replace(ROOT_PLACEHOLDER, `<div id="root">${markup}</div>`);

  const links = [...html.matchAll(STYLESHEET_LINK)];
  if (links.length !== 1)
    fail(
      `${file}: expected exactly one stylesheet <link>, found ${links.length}`
    );
  const [link, href] = links[0];
  const css = await readFile(resolve(DIST, `.${href}`), "utf8");
  html = html.replace(
    link,
    `<style>${css}</style>${link.replace(">", ' media="print">')}`
  );

  // Every inline <style> on the page (the stylesheet above and the
  // <noscript> reveal rule) needs its hash in the CSP.
  for (const [, text] of html.matchAll(/<style>([\s\S]*?)<\/style>/g))
    inlineStyleHashes.add(sha256(text));

  await writeFile(path, html);
  console.log(
    `prerender: ${file} (${(markup.length / 1024).toFixed(1)} KB of markup, ${(css.length / 1024).toFixed(1)} KB CSS inlined)`
  );
}

const headersPath = resolve(DIST, "_headers");
const headers = await readFile(headersPath, "utf8");
if (!CSP_STYLE_SRC.test(headers))
  fail("dist/_headers: no CSP header with style-src 'self' to add hashes to");
await writeFile(
  headersPath,
  headers.replace(CSP_STYLE_SRC, `$1 ${[...inlineStyleHashes].join(" ")}`)
);
console.log(
  `prerender: added ${inlineStyleHashes.size} inline-style hashes to the CSP in dist/_headers`
);

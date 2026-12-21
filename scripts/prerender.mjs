#!/usr/bin/env node
// Last step of `npm run build`, for each public page's built HTML in dist/:
//
// 1. Prerender: writes the page's markup into <div id="root"></div>, so the
//    content is in the HTML itself (view-source) and paints before any JS.
//    Cloudflare's email_off comments go around it, so Email Address
//    Obfuscation doesn't replace addresses with "[email protected]" (which
//    crawlers would index, and which wouldn't match what React hydrates).
// 2. Inline CSS: copies the site stylesheet into a <style> in <head>, so
//    first paint doesn't wait for a separate CSS request. The original
//    <link> is kept with media="print": it doesn't block rendering, but it
//    tells Vite's chunk preloader the stylesheet is already on the page
//    (otherwise loading a lazy chunk re-injects it and re-fetches fonts).
// 3. JSON-LD: writes the structured data from src/structured-data.ts into
//    <head>, then re-reads the finished page and checks it.
// 4. CSP: adds the SHA-256 of every inline <script> and <style> to
//    script-src and style-src in the Content-Security-Policy(-Report-Only)
//    header in dist/_headers, so the policy can allow exactly these instead
//    of 'unsafe-inline'.
//
// Fails the build (exit 1) rather than shipping a broken page if any page
// throws, renders (nearly) empty, has no <h1>, still contains React
// streaming output, if the structured data isn't exactly one of each
// expected type or doesn't match the page's own title, URL and visible FAQ,
// if two pages share a title or description, if an email address isn't protected by email_off, or if a
// placeholder/stylesheet/CSP header isn't found
// exactly where expected.
import { createHash } from "node:crypto";
import { readdir, readFile, writeFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";

const DIST = resolve("dist");
const ROOT_PLACEHOLDER = '<div id="root"></div>';
const JSON_LD_PLACEHOLDER = /<!-- json-ld:.*?-->/g;
const JSON_LD_SCRIPT =
  /<script type="application\/ld\+json">([\s\S]*?)<\/script>/g;
const EMAIL_OFF = "<!--email_off-->";
const EMAIL_ON = "<!--/email_off-->";
const EMAIL = /mailto:|[\w.+-]+@[\w-]+(?:\.[\w-]+)+/;
const OBFUSCATED_EMAIL =
  /\/cdn-cgi\/l\/email-protection|\[email(?:\s|&nbsp;|&#160;)protected\]/;
const MIN_MARKUP_LENGTH = 1000;
const STYLESHEET_LINK =
  /<link rel="stylesheet" crossorigin href="(\/assets\/[^"]+\.css)">/g;
/** The CSP header line in _headers, up to the end of `directive` 'self'. */
const cspSource = (directive) =>
  new RegExp(
    `^(\\s*Content-Security-Policy(?:-Report-Only)?:.*?\\b${directive} 'self')`,
    "m"
  );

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

const inlineScriptHashes = new Set();
const inlineStyleHashes = new Set();

/** Text as React escapes it in markup. */
const escapeHtml = (text) =>
  text.replace(
    /[&<>"']/g,
    (char) =>
      ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#x27;",
      })[char]
  );

const unescapeHtml = (text) =>
  text
    .replaceAll("&quot;", '"')
    .replaceAll("&#39;", "'")
    .replaceAll("&lt;", "<")
    .replaceAll("&gt;", ">")
    .replaceAll("&amp;", "&");

/** The title, description and canonical URL in a page's <head>. */
function readHead(file, html) {
  const read = (name, pattern) => {
    const matches = [...html.matchAll(pattern)];
    if (matches.length !== 1)
      fail(`${file}: expected one ${name}, found ${matches.length}`);
    return unescapeHtml(matches[0][1]);
  };
  return {
    title: read("<title>", /<title>([^<]+)<\/title>/g),
    description: read(
      "meta description",
      /<meta\s+name="description"\s+content="([^"]+)"/g
    ),
    canonical: read(
      "canonical link",
      /<link\s+rel="canonical"\s+href="([^"]+)"/g
    ),
  };
}

const PAGE_TYPES = ["WebPage", "AboutPage", "ContactPage"];
const seen = new Map(); // every title, description and canonical so far
let organization; // the first page's Organization block, to compare the rest to

/** Checks the JSON-LD in a finished page, as a crawler would read it. */
function checkJsonLd(file, html, markup, head) {
  const blocks = [...html.matchAll(JSON_LD_SCRIPT)].map(([, text]) => {
    try {
      return JSON.parse(text);
    } catch (error) {
      return fail(`${file}: invalid JSON-LD: ${error.message}`);
    }
  });
  const ofType = (...types) =>
    blocks.filter((block) => types.includes(block["@type"]));

  const isRealPage = file !== "404.html";
  const faqs = entry.faqsFor(file);
  for (const [type, expected] of [
    ["Organization", isRealPage ? 1 : 0],
    ["WebSite", isRealPage ? 1 : 0],
    ["BreadcrumbList", isRealPage && file !== "index.html" ? 1 : 0],
    ["FAQPage", faqs.length ? 1 : 0],
  ])
    if (ofType(type).length !== expected)
      fail(
        `${file}: expected ${expected} ${type} JSON-LD block(s), found ${ofType(type).length}`
      );

  if (isRealPage) {
    const current = JSON.stringify(ofType("Organization")[0]);
    organization ??= current;
    if (current !== organization)
      fail(`${file}: Organization JSON-LD differs from the other pages`);

    const webPages = ofType(...PAGE_TYPES);
    if (webPages.length !== 1 || webPages[0].url !== head.canonical)
      fail(`${file}: expected one WebPage JSON-LD block for this page's URL`);
    for (const list of ofType("BreadcrumbList"))
      if (list.itemListElement.at(-1)?.item !== head.canonical)
        fail(`${file}: the breadcrumb doesn't end at this page's URL`);
  }

  for (const faqPage of ofType("FAQPage")) {
    const questions = faqPage.mainEntity ?? [];
    if (questions.length !== faqs.length)
      fail(
        `${file}: FAQPage has ${questions.length} questions, its content has ${faqs.length}`
      );
    faqs.forEach(({ question, answer }, index) => {
      const item = questions[index];
      if (item.name !== question || item.acceptedAnswer?.text !== answer)
        fail(`${file}: FAQPage doesn't match its content at "${question}"`);
      for (const text of [question, answer])
        if (!markup.includes(escapeHtml(text)))
          fail(`${file}: FAQ text isn't on the page: "${text}"`);
    });
  }
}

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
  html = html.replace(
    ROOT_PLACEHOLDER, // Outside #root, so React never sees the comments.
    () => `${EMAIL_OFF}<div id="root">${markup}</div>${EMAIL_ON}`
  );

  // 404.html has no canonical, and nothing to describe.
  const head = file === "404.html" ? null : readHead(file, html);
  for (const [name, value] of Object.entries(head ?? {})) {
    if (seen.has(value))
      fail(`${file}: same ${name} as ${seen.get(value)}: "${value}"`);
    seen.set(value, file);
  }
  const jsonLd = entry.jsonLdFor(file, head);
  const placeholders = html.match(JSON_LD_PLACEHOLDER)?.length ?? 0;
  if (placeholders !== (jsonLd.length ? 1 : 0))
    fail(`${file}: found ${placeholders} json-ld placeholders`);
  // "<" is escaped so no text can ever close the <script> early.
  html = html.replace(JSON_LD_PLACEHOLDER, () =>
    jsonLd
      .map(
        (block) =>
          `<script type="application/ld+json">${JSON.stringify(block).replaceAll("<", "\\u003c")}</script>`
      )
      .join("\n    ")
  );
  checkJsonLd(file, html, markup, head);

  const links = [...html.matchAll(STYLESHEET_LINK)];
  if (links.length !== 1)
    fail(
      `${file}: expected exactly one stylesheet <link>, found ${links.length}`
    );
  const [link, href] = links[0];
  const css = await readFile(resolve(DIST, `.${href}`), "utf8");
  html = html.replace(
    link,
    () => `<style>${css}</style>${link.replace(">", ' media="print">')}`
  );

  // Every inline <style> on the page (the stylesheet above and the
  // <noscript> reveal rule) needs its hash in the CSP.
  for (const [, text] of html.matchAll(/<style>([\s\S]*?)<\/style>/g))
    inlineStyleHashes.add(sha256(text));
  // Likewise every inline <script>. JSON-LD is data, so CSP ignores it.
  for (const [, attributes, text] of html.matchAll(
    /<script\b([^>]*)>([\s\S]*?)<\/script>/g
  ))
    if (!/\bsrc=|application\/ld\+json/.test(attributes))
      inlineScriptHashes.add(sha256(text));

  await writeFile(path, html);
  console.log(
    `prerender: ${file} (${(markup.length / 1024).toFixed(1)} KB of markup, ${(css.length / 1024).toFixed(1)} KB CSS inlined)`
  );
}

// Re-read every built page, including ones that aren't prerendered.
for (const file of await readdir(DIST, { recursive: true })) {
  if (!file.endsWith(".html")) continue;
  const html = await readFile(resolve(DIST, file), "utf8");
  if (OBFUSCATED_EMAIL.test(html))
    fail(`${file}: contains an obfuscated email address`);
  const body = html.slice(html.indexOf("<body"));
  const unprotected = body
    .split(EMAIL_OFF)
    .map((part, index) =>
      index ? part.split(EMAIL_ON).slice(1).join("") : part
    )
    .join("");
  if (EMAIL.test(unprotected))
    fail(`${file}: email address outside ${EMAIL_OFF}...${EMAIL_ON}`);
}

const headersPath = resolve(DIST, "_headers");
let headers = await readFile(headersPath, "utf8");
for (const [directive, hashes] of [
  ["script-src", inlineScriptHashes],
  ["style-src", inlineStyleHashes],
]) {
  if (!cspSource(directive).test(headers))
    fail(`dist/_headers: no CSP header with ${directive} 'self'`);
  headers = headers.replace(
    cspSource(directive),
    (match) => `${match} ${[...hashes].join(" ")}`
  );
  console.log(`prerender: added ${hashes.size} ${directive} hashes to the CSP`);
}
await writeFile(headersPath, headers);

#!/usr/bin/env node
// Part of `npm run build`: writes dist/sitemap.xml.
//
// <lastmod> is the date of the last git commit that touched a page's
// content files (the lists below), never the build date. Styling, tooling
// and shared header/footer changes don't count.
//
// - Full git history: uses the git dates. If the committed
//   sitemap-dates.json differs, updates the file and FAILS the build until
//   the update is committed, so shallow builds never publish a stale date.
//   While a page's content has uncommitted changes, today's date is used and
//   the build only warns: commit the updated file together with the content.
// - Shallow clone or no git (e.g. a CI checkout, where every file looks as
//   if it changed in the newest commit): uses sitemap-dates.json as is.
//
// To add a page, add it here. A page with no date fails the build.
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

const ORIGIN = "https://treqlio.com";
const DATES_FILE = "scripts/sitemap-dates.json";
const content = (...names) => names.map((name) => `src/content/${name}.ts`);

const PAGES = {
  "/": content(
    "hero",
    "current-vs-treqlio",
    "kpi-showcase",
    "product-story",
    "category",
    "audience",
    "faq",
    "cta",
    "waitlist"
  ),
  "/about/": content("about"),
  "/contact/": content("contact"),
  "/product/": content("product", "product-story"),
  "/kpi-management-vs-spreadsheets/": content("kpi-vs-spreadsheets"),
  "/what-is-kpi-management/": content("what-is-kpi-management"),
  "/privacy/": content("legal"),
  "/terms/": content("legal"),
};

const fail = (message) => {
  console.error(`sitemap: ${message}`);
  process.exit(1);
};
const git = (...args) =>
  execFileSync("git", args, {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "ignore"],
  }).trim();

function hasFullHistory() {
  try {
    return git("rev-parse", "--is-shallow-repository") === "false";
  } catch {
    return false; // git missing, or not a repository
  }
}

const fullHistory = hasFullHistory();
// With git available, read the committed version rather than the file on
// disk, so an updated but uncommitted file still counts as stale.
const committed = JSON.parse(
  fullHistory
    ? git("show", `HEAD:${DATES_FILE}`)
    : readFileSync(DATES_FILE, "utf8")
);
const dates = {};
const today = new Date().toLocaleDateString("en-CA"); // YYYY-MM-DD, local time
const uncommitted = [];

for (const [route, files] of Object.entries(PAGES)) {
  for (const file of files)
    if (!existsSync(file)) fail(`${route}: content file ${file} not found`);
  if (!existsSync(resolve("dist", `.${route}`, "index.html")))
    fail(`${route}: no built page in dist/`);

  let date = committed[route];
  if (fullHistory && git("status", "--porcelain", "--", ...files)) {
    uncommitted.push(route);
    date = today;
  } else if (fullHistory)
    date = git("log", "-1", "--format=%cs", "--", ...files);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date ?? ""))
    fail(`${route}: no valid last-modified date (got "${date ?? ""}")`);
  dates[route] = date;
}

const urls = Object.entries(dates).map(
  ([route, date]) =>
    `  <url>\n    <loc>${ORIGIN}${route}</loc>\n    <lastmod>${date}</lastmod>\n  </url>\n`
);
writeFileSync(
  "dist/sitemap.xml",
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join("")}</urlset>\n`
);
console.log(
  `sitemap: ${urls.length} URLs, dates from ${fullHistory ? "git history" : `${DATES_FILE} (shallow clone or no git)`}`
);

if (fullHistory && JSON.stringify(dates) !== JSON.stringify(committed)) {
  writeFileSync(DATES_FILE, `${JSON.stringify(dates, null, 2)}\n`);
  const isStale = Object.keys({ ...dates, ...committed }).some(
    (route) => dates[route] !== committed[route] && !uncommitted.includes(route)
  );
  if (isStale)
    fail(
      `the committed ${DATES_FILE} is out of date. Run npm run build and commit ${DATES_FILE} (this build has just updated it).`
    );
  console.warn(
    `sitemap: updated ${DATES_FILE} for uncommitted content (${uncommitted.join(", ")}). Commit it on the same day as the content.`
  );
}

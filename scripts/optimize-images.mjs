#!/usr/bin/env node
// One-off image optimizer. Its outputs are committed to public/images/, so
// it is NOT part of `npm run build`; re-run it only when a source PNG
// changes:  node scripts/optimize-images.mjs
//
// Uses sharp, which is already installed as a dependency of wrangler
// (via miniflare); no extra package is added for this.
//
// - Product-story screenshots: AVIF + WebP at 960w and 1536w. They're shown
//   with transform: scale(1.5), so a ~634px box displays ~950px of the image
//   (≈1900px on a 2x screen); smaller widths would look soft. 1536w is the
//   source width, so nothing is ever upscaled.
// - Logo mark: 56px and 112px WebP for the 22–28px header/footer/admin
//   logo (1x/2x/4x), plus a lossless recompress of the 512px PNG in place
//   (same URL; it's the JSON-LD logo and the source for the icons).
import { readFile, writeFile, stat } from "node:fs/promises";
import sharp from "sharp";

const SCREENSHOTS = [
  "public/images/corrected/hr-overview-corrected.png",
  "public/images/corrected/employee-kpi-sheet-corrected.png",
  "public/images/corrected/hr-performance-tracking-corrected.png",
];
const SCREENSHOT_WIDTHS = [960, 1536];
const LOGO = "public/images/logo-mark.png";
const LOGO_WIDTHS = [56, 112];

const kb = (n) => `${(n / 1024).toFixed(1)} KB`;

for (const src of SCREENSHOTS) {
  const base = src.replace(/\.png$/, "");
  for (const width of SCREENSHOT_WIDTHS) {
    const img = sharp(src).resize({ width, withoutEnlargement: true });
    const avif = await img.clone().avif({ quality: 55, effort: 6 }).toBuffer();
    const webp = await img.clone().webp({ quality: 80, effort: 6 }).toBuffer();
    await writeFile(`${base}-${width}.avif`, avif);
    await writeFile(`${base}-${width}.webp`, webp);
    console.log(
      `${base}-${width}: avif ${kb(avif.length)}, webp ${kb(webp.length)}`
    );
  }
}

for (const width of LOGO_WIDTHS) {
  const webp = await sharp(LOGO)
    .resize({ width })
    .webp({ quality: 90 })
    .toBuffer();
  await writeFile(LOGO.replace(/\.png$/, `-${width}.webp`), webp);
  console.log(`logo-mark-${width}.webp: ${kb(webp.length)}`);
}

// Lossless only: full-color PNG at max zlib level. (Don't pass `effort`:
// in sharp that switches on palette quantization, which is lossy.) Only
// written if it's smaller AND decodes to identical pixels; for the current
// logo it isn't smaller, so the original is kept.
const original = await readFile(LOGO);
const recompressed = await sharp(original)
  .png({ compressionLevel: 9, palette: false })
  .toBuffer();
const [a, b] = await Promise.all(
  [original, recompressed].map((buf) =>
    sharp(buf).ensureAlpha().raw().toBuffer()
  )
);
if (recompressed.length < original.length && a.equals(b)) {
  await writeFile(LOGO, recompressed);
  console.log(
    `logo-mark.png: ${kb(original.length)} -> ${kb(recompressed.length)} (pixel-identical)`
  );
} else {
  console.log(`logo-mark.png: kept as is (${kb((await stat(LOGO)).size)})`);
}

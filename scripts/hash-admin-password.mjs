#!/usr/bin/env node
// Offline helper: generates an ADMIN_PASSWORD_HASH value using the exact
// same algorithm the Cloudflare Pages Function verifies with (PBKDF2-SHA256
// via Web Crypto), so the hash this prints is guaranteed compatible.
//
// Usage (preferred — the prompt masks input, nothing is echoed or logged):
//   node scripts/hash-admin-password.mjs
//
// Usage (avoid if possible — the password is passed as a CLI argument,
// which most shells record in on-disk history, e.g. ~/.bash_history):
//   node scripts/hash-admin-password.mjs "a password passed as an argument"
//
// This file is never deployed — it only runs locally to produce a value
// you paste into `wrangler pages secret put ADMIN_PASSWORD_HASH`.

import { webcrypto } from "node:crypto";
import readline from "node:readline";

// Cloudflare Workers' crypto.subtle.deriveBits hard-caps PBKDF2 at 100,000
// iterations (throws NotSupportedError above it) — Node's webcrypto has no
// such limit, so a hash generated here above 100,000 would verify fine in
// this script but can never be verified by the deployed Pages Function.
// Keep this in sync by hand with MAX_PBKDF2_ITERATIONS in
// functions/_lib/admin-auth.ts. 100,000 is the max this platform allows.
const ITERATIONS = 100_000;

function toBase64(bytes) {
  return Buffer.from(bytes).toString("base64");
}

async function hashPassword(password) {
  const salt = webcrypto.getRandomValues(new Uint8Array(16));
  const keyMaterial = await webcrypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(password),
    "PBKDF2",
    false,
    ["deriveBits"]
  );
  const bits = await webcrypto.subtle.deriveBits(
    { name: "PBKDF2", salt, iterations: ITERATIONS, hash: "SHA-256" },
    keyMaterial,
    256
  );
  return `pbkdf2$${ITERATIONS}$${toBase64(salt)}$${toBase64(bits)}`;
}

// Masks the typed password so it never appears in the terminal's own
// scrollback — only the prompt text itself is echoed, not keystrokes.
async function promptForPassword() {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  const prompt = "Admin password to hash: ";
  let promptWritten = false;
  rl._writeToOutput = (fragment) => {
    if (!promptWritten) {
      rl.output.write(fragment);
      promptWritten = fragment.includes(prompt) || promptWritten;
    }
    // Any further write (the typed characters, and the newline on Enter)
    // is silently swallowed instead of echoed.
  };
  return new Promise((resolve) => {
    rl.question(prompt, (answer) => {
      rl.close();
      process.stdout.write("\n");
      resolve(answer);
    });
  });
}

const [, , argPassword] = process.argv;
const password = argPassword ?? (await promptForPassword());

if (!password || password.length < 8) {
  console.error("Password must be at least 8 characters.");
  process.exit(1);
}

const hash = await hashPassword(password);
console.log("\nADMIN_PASSWORD_HASH value (paste this, not the plaintext password):\n");
console.log(hash);
console.log("\nSet it with:\n  wrangler pages secret put ADMIN_PASSWORD_HASH\n(then paste the value above when prompted)\n");

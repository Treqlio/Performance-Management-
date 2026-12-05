#!/usr/bin/env node
// Offline helper: generates an ADMIN_PASSWORD_HASH value using the exact
// same algorithm the Cloudflare Pages Function verifies with (PBKDF2-SHA256
// via Web Crypto), so the hash this prints is guaranteed compatible.
//
// Usage:
//   node scripts/hash-admin-password.mjs
//   node scripts/hash-admin-password.mjs "a password passed as an argument"
//
// This file is never deployed — it only runs locally to produce a value
// you paste into `wrangler pages secret put ADMIN_PASSWORD_HASH`.

import { webcrypto } from "node:crypto";
import readline from "node:readline";

const ITERATIONS = 210_000;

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

async function promptForPassword() {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  return new Promise((resolve) => {
    rl.question("Admin password to hash: ", (answer) => {
      rl.close();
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

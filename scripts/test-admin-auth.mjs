#!/usr/bin/env node
// Standalone unit tests for the PBKDF2 hash format in
// functions/_lib/admin-auth.ts (verifyPassword/derivePbkdf2) and the
// hash-admin-password.mjs generator, run via plain `node` since this repo
// has no test runner (see docs/analytics-dashboard.md's testing section).
//
// The functions below are a deliberate duplicate of admin-auth.ts's pure
// crypto logic (it can't be imported directly — that file also imports
// D1/Workers-only modules that don't resolve under plain Node). Keep this
// in sync by hand if derivePbkdf2/verifyPassword/MAX_PBKDF2_ITERATIONS
// change — same convention as workers/sync-worker's apps-script-client.ts.
//
// Uses only throwaway local test passwords, never a real credential.

import { webcrypto } from "node:crypto";

const MAX_PBKDF2_ITERATIONS = 100_000;

function toBase64(bytes) {
  return Buffer.from(bytes).toString("base64");
}
function fromBase64(value) {
  return new Uint8Array(Buffer.from(value, "base64"));
}
function timingSafeEqual(a, b) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i];
  return diff === 0;
}
async function derivePbkdf2(password, salt, iterations) {
  const keyMaterial = await webcrypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(password),
    "PBKDF2",
    false,
    ["deriveBits"]
  );
  const bits = await webcrypto.subtle.deriveBits(
    { name: "PBKDF2", salt, iterations, hash: "SHA-256" },
    keyMaterial,
    256
  );
  return new Uint8Array(bits);
}
async function hashPassword(password, iterations = MAX_PBKDF2_ITERATIONS) {
  const salt = webcrypto.getRandomValues(new Uint8Array(16));
  const bits = await derivePbkdf2(password, salt, iterations);
  return `pbkdf2$${iterations}$${toBase64(salt)}$${toBase64(bits)}`;
}
async function verifyPassword(password, storedHash) {
  const parts = storedHash.split("$");
  if (parts.length !== 4 || parts[0] !== "pbkdf2") return false;

  const iterations = Number.parseInt(parts[1], 10);
  if (!Number.isFinite(iterations) || iterations <= 0) return false;

  if (iterations > MAX_PBKDF2_ITERATIONS) return false;

  const salt = fromBase64(parts[2]);
  const expected = fromBase64(parts[3]);
  const actual = await derivePbkdf2(password, salt, iterations);
  return timingSafeEqual(actual, expected);
}

let passed = 0;
let failed = 0;
async function check(name, actual, expected) {
  const ok = actual === expected;
  console.log(`${ok ? "PASS" : "FAIL"} - ${name}`);
  if (ok) passed++;
  else {
    failed++;
    console.log(`     expected ${expected}, got ${actual}`);
  }
}

const TEST_PASSWORD = "throwaway-test-password-001";
const WRONG_PASSWORD = "definitely-not-the-password";

// 1. Correct password verification
{
  const hash = await hashPassword(TEST_PASSWORD);
  await check("correct password verifies", await verifyPassword(TEST_PASSWORD, hash), true);
}

// 2. Incorrect password rejection
{
  const hash = await hashPassword(TEST_PASSWORD);
  await check("incorrect password rejected", await verifyPassword(WRONG_PASSWORD, hash), false);
}

// 3. Invalid/malformed hash rejection
{
  await check("wrong scheme prefix rejected", await verifyPassword(TEST_PASSWORD, "bcrypt$10$abc$def"), false);
  await check("too few parts rejected", await verifyPassword(TEST_PASSWORD, "pbkdf2$100000$onlysalt"), false);
  await check("empty string rejected", await verifyPassword(TEST_PASSWORD, ""), false);
  await check("non-numeric iterations rejected", await verifyPassword(TEST_PASSWORD, "pbkdf2$abc$c2FsdA==$aGFzaA=="), false);
}

// 4. Unsupported iteration-count handling — the actual production bug.
// Must return false (not throw) for a hash above the runtime's cap.
{
  const bugHash = await hashPassword(TEST_PASSWORD, 210_000);
  let threw = false;
  let result;
  try {
    result = await verifyPassword(TEST_PASSWORD, bugHash);
  } catch {
    threw = true;
  }
  await check("210,000-iteration hash does not throw", threw, false);
  await check("210,000-iteration hash is rejected, not crashed", result, false);

  await check(
    "exactly 100,000 iterations (the cap) still verifies",
    await verifyPassword(TEST_PASSWORD, await hashPassword(TEST_PASSWORD, 100_000)),
    true
  );
  await check(
    "100,001 iterations (one over the cap) is rejected",
    await verifyPassword(TEST_PASSWORD, await hashPassword(TEST_PASSWORD, 100_001)),
    false
  );
}

// 5. Existing (real) production hash compatibility — cannot be tested
// here without the real admin password, which must never appear in a
// test. Documented instead, in the final report, as a cryptographic
// impossibility: a hash recorded with 210,000 iterations cannot verify
// under any other iteration count, by construction of PBKDF2.
console.log("SKIP - existing production hash compatibility (requires real password; see report)");

// 6. New hash generation and verification (round trip at the fixed cap)
{
  const hash = await hashPassword(TEST_PASSWORD, 100_000);
  await check("new hash uses 100000 iterations", hash.split("$")[1], "100000");
  await check("new hash round-trips", await verifyPassword(TEST_PASSWORD, hash), true);
}

console.log(`\n${passed} passed, ${failed} failed`);
if (failed > 0) process.exit(1);

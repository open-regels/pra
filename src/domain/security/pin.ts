// Access code ("toegangscode") rules, free of React and Expo so they can be unit-tested.
//
// Security model (plan §8, docs/security.md): the code is an app-level gate, like a banking
// app's PIN. It is never stored; only a salted PBKDF2-SHA256 verifier is kept in the
// Keychain/Keystore. The data itself is encrypted with a random key that the OS protects.
import { pbkdf2Async } from '@noble/hashes/pbkdf2.js';
import { sha256 } from '@noble/hashes/sha2.js';
import { bytesToHex, hexToBytes } from '@noble/hashes/utils.js';

export const PIN_LENGTH = 5;
/** Erase the app's data after this many consecutive wrong codes (plan §8). */
export const MAX_ATTEMPTS = 10;

export type PinVerifier = { v: 1; salt: string; iterations: number; hash: string };

export function isValidPinFormat(pin: string): boolean {
  return new RegExp(`^\\d{${PIN_LENGTH}}$`).test(pin);
}

/** Codes too easy to guess: one digit repeated, or a straight run up or down. */
export function isTooSimple(pin: string): boolean {
  if (/^(\d)\1+$/.test(pin)) return true;
  const d = [...pin].map(Number);
  const steps = d.slice(1).map((x, i) => x - d[i]);
  return steps.every((s) => s === 1) || steps.every((s) => s === -1);
}

export async function createVerifier(pin: string, salt: Uint8Array, iterations: number): Promise<PinVerifier> {
  const hash = await pbkdf2Async(sha256, pin, salt, { c: iterations, dkLen: 32 });
  return { v: 1, salt: bytesToHex(salt), iterations, hash: bytesToHex(hash) };
}

export async function verifyPin(pin: string, verifier: PinVerifier): Promise<boolean> {
  const hash = await pbkdf2Async(sha256, pin, hexToBytes(verifier.salt), { c: verifier.iterations, dkLen: 32 });
  return constantTimeEqual(hash, hexToBytes(verifier.hash));
}

function constantTimeEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i];
  return diff === 0;
}

/**
 * Seconds to wait before the next attempt, after `failures` consecutive wrong codes.
 * Four free tries, then a growing delay; at MAX_ATTEMPTS the data is erased instead.
 */
export function lockoutSeconds(failures: number): number {
  const table: Record<number, number> = { 5: 30, 6: 60, 7: 300, 8: 900, 9: 3600 };
  if (failures < 5) return 0;
  return table[failures] ?? 3600;
}

export type AttemptState = { failures: number; blockedUntil: number };

/** Applies one attempt's outcome. Returns the new state and whether the data must be erased. */
export function registerAttempt(state: AttemptState, ok: boolean, now: number): { state: AttemptState; erase: boolean } {
  if (ok) return { state: { failures: 0, blockedUntil: 0 }, erase: false };
  const failures = state.failures + 1;
  if (failures >= MAX_ATTEMPTS) return { state: { failures, blockedUntil: 0 }, erase: true };
  return { state: { failures, blockedUntil: now + lockoutSeconds(failures) * 1000 }, erase: false };
}

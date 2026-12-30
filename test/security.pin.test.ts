import { describe, expect, it } from 'vitest';

import {
  MAX_ATTEMPTS,
  createVerifier,
  isTooSimple,
  isValidPinFormat,
  lockoutSeconds,
  registerAttempt,
  verifyPin,
} from '../src/domain/security/pin';

const salt = new Uint8Array(16).fill(7);

describe('access code', () => {
  it('accepts exactly five digits', () => {
    expect(isValidPinFormat('12890')).toBe(true);
    expect(isValidPinFormat('1289')).toBe(false);
    expect(isValidPinFormat('12a90')).toBe(false);
  });

  it('rejects repeated digits and straight runs', () => {
    expect(isTooSimple('11111')).toBe(true);
    expect(isTooSimple('12345')).toBe(true);
    expect(isTooSimple('98765')).toBe(true);
    expect(isTooSimple('31415')).toBe(false);
  });

  it('verifies the right code and rejects a wrong one, without storing the code', async () => {
    const v = await createVerifier('31415', salt, 1000);
    expect(JSON.stringify(v)).not.toContain('31415');
    expect(await verifyPin('31415', v)).toBe(true);
    expect(await verifyPin('31416', v)).toBe(false);
  });

  it('gives four free tries, then a growing delay, and erases at the tenth failure', () => {
    expect([1, 2, 3, 4].map(lockoutSeconds)).toEqual([0, 0, 0, 0]);
    expect([5, 6, 7, 8, 9].map(lockoutSeconds)).toEqual([30, 60, 300, 900, 3600]);

    let state = { failures: 0, blockedUntil: 0 };
    let erase = false;
    for (let i = 1; i <= MAX_ATTEMPTS; i++) ({ state, erase } = registerAttempt(state, false, 0));
    expect(erase).toBe(true);
    expect(registerAttempt({ failures: 9, blockedUntil: 5 }, true, 0)).toEqual({ state: { failures: 0, blockedUntil: 0 }, erase: false });
  });
});

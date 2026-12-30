// The web version of vault.ts, for the demo on GitHub Pages (plan phase 9).
//
// A browser has no Keychain or Keystore, so the key cannot be kept apart from the data as on
// a phone. Instead the key is derived from the access code (PBKDF2, WebCrypto) and kept in
// memory only while the app is unlocked; the personal data is stored AES-GCM encrypted in
// local storage. This is less safe than the phone app, and the demo says so.
//
// Retention: the data stays in this browser until the user removes it ("Remove my data", or
// clearing the site's data), and is erased when the demo has not been opened for
// RETENTION_DAYS days.
import { getRandomBytes } from 'expo-crypto';

import Storage from '../storage';

export const RETENTION_DAYS = 30;
const PBKDF2_ITERATIONS = 310_000;

const K = {
  pin: 'pra.pin.v1',
  attempts: 'pra.pin.attempts.v1',
  biometrics: 'pra.biometrics.v1',
  onboarded: 'pra.onboarded.v1',
} as const;
const VAULT = 'pra.vault.v1';
const LAST_OPENED = 'pra.lastOpened.v1';

const ls: globalThis.Storage | null = typeof localStorage === 'undefined' ? null : localStorage;
const read = (k: string) => ls?.getItem(k) ?? null;
const write = (k: string, v: string) => ls?.setItem(k, v);
const remove = (k: string) => ls?.removeItem(k);

export const secrets = {
  get: (key: keyof typeof K) => read(K[key]),
  set: (key: keyof typeof K, value: string) => write(K[key], value),
  remove: async (key: keyof typeof K) => remove(K[key]),
};

export const randomBytes = (n: number): Uint8Array => getRandomBytes(n);

type Sealed = { v: 1; salt: string; iv: string; data: string };

const b64 = (b: Uint8Array) => btoa(String.fromCharCode(...b));
const unb64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

let key: CryptoKey | null = null;
let salt: Uint8Array | null = null;
let docs = new Map<string, unknown>();
let saving: Promise<void> = Promise.resolve();

async function deriveKey(pin: string, s: Uint8Array): Promise<CryptoKey> {
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(pin), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', hash: 'SHA-256', salt: s as BufferSource, iterations: PBKDF2_ITERATIONS },
    base,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  );
}

function save(): void {
  const k = key;
  const s = salt;
  if (!k || !s) return;
  const plain = new TextEncoder().encode(JSON.stringify(Object.fromEntries(docs)));
  saving = saving.then(async () => {
    const iv = randomBytes(12);
    const data = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: iv as BufferSource }, k, plain));
    write(VAULT, JSON.stringify({ v: 1, salt: b64(s), iv: b64(iv), data: b64(data) } satisfies Sealed));
  });
}

/** Opens the vault with the access code: derives the key and decrypts the data into memory. */
export async function unlockVault(pin?: string): Promise<void> {
  if (key && pin === undefined) return; // just set with setVaultPin, during onboarding
  if (pin === undefined) throw new Error('The web vault opens only with the access code');
  await saving.catch(() => undefined); // a write from before the app locked
  const raw = read(VAULT);
  if (!raw) return setVaultPin(pin);
  const sealed = JSON.parse(raw) as Sealed;
  const s = unb64(sealed.salt);
  const k = await deriveKey(pin, s);
  const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(sealed.iv) as BufferSource }, k, unb64(sealed.data) as BufferSource);
  docs = new Map(Object.entries(JSON.parse(new TextDecoder().decode(plain))));
  key = k;
  salt = s;
  write(LAST_OPENED, String(Date.now()));
}

/** The app locked itself again: forget the key and the decrypted data. */
export function lockVault(): void {
  if (!key) return;
  const pending = saving;
  key = null;
  salt = null;
  void pending.finally(() => {
    if (!key) docs = new Map();
  });
}

/** A new access code: a new key, and the data encrypted again under it. */
export async function setVaultPin(pin: string): Promise<void> {
  salt = randomBytes(16);
  key = await deriveKey(pin, salt);
  write(LAST_OPENED, String(Date.now()));
  save();
  await saving;
}

/** Erases everything when the demo has not been opened for RETENTION_DAYS days. */
export async function applyRetention(now = Date.now()): Promise<boolean> {
  const last = Number(read(LAST_OPENED));
  if (!last || now - last <= RETENTION_DAYS * 24 * 60 * 60 * 1000) return false;
  await eraseAll();
  return true;
}

// Like the phone's vault before it is opened: callers expect an error while locked. Before
// the first access code (onboarding) there is no stored vault yet, and documents wait in memory.
function assertOpen() {
  if (!key && read(VAULT) !== null) throw new Error('The vault is locked');
}

/** Small JSON documents, kept decrypted in memory while unlocked. */
export const vaultKv = {
  get<T>(k: string): T | null {
    assertOpen();
    return (docs.get(k) as T | undefined) ?? null;
  },
  set(k: string, value: unknown) {
    assertOpen();
    docs.set(k, value);
    save();
  },
};

/** Erases everything the demo stored in this browser. */
export async function eraseAll(): Promise<void> {
  await saving.catch(() => undefined);
  key = null;
  salt = null;
  docs = new Map();
  for (const k of [...Object.values(K), VAULT, LAST_OPENED]) remove(k);
  Storage.clearSync();
}

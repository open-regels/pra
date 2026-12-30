// Encrypted local storage: the Keychain/Keystore for small secrets, and an SQLCipher
// database for personal data. Nothing here leaves the device. On the web (the demo,
// plan phase 9), vault.web.ts takes its place.
import { getRandomBytes } from 'expo-crypto';
import * as SecureStore from 'expo-secure-store';
import * as SQLite from 'expo-sqlite';
import Storage from '../storage';

const OPTS: SecureStore.SecureStoreOptions = {
  // Readable only while the phone is unlocked, never synced or restored to another device.
  keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
};

const K = {
  dbKey: 'pra.db.key.v1',
  pin: 'pra.pin.v1',
  attempts: 'pra.pin.attempts.v1',
  biometrics: 'pra.biometrics.v1',
  onboarded: 'pra.onboarded.v1',
} as const;

export const secrets = {
  get: (key: keyof typeof K) => SecureStore.getItem(K[key], OPTS),
  set: (key: keyof typeof K, value: string) => SecureStore.setItem(K[key], value, OPTS),
  remove: (key: keyof typeof K) => SecureStore.deleteItemAsync(K[key], OPTS),
};

export const randomBytes = (n: number): Uint8Array => getRandomBytes(n);

const DB_NAME = 'pra.db';
let db: SQLite.SQLiteDatabase | null = null;

const toHex = (b: Uint8Array) => Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');

/** Opens (and on first use creates) the encrypted database. Refuses to run unencrypted. */
export function openVault(): SQLite.SQLiteDatabase {
  if (db) return db;
  let key = secrets.get('dbKey');
  if (!key) {
    key = toHex(randomBytes(32));
    secrets.set('dbKey', key);
  }
  const conn = SQLite.openDatabaseSync(DB_NAME);
  const cipher = conn.getFirstSync<{ cipher_version: string }>('PRAGMA cipher_version');
  if (!cipher) {
    conn.closeSync();
    throw new Error('SQLCipher is not in this build, so personal data would not be encrypted. Rebuild with useSQLCipher.');
  }
  // Raw 256-bit key (x'…' form): SQLCipher skips its own key derivation.
  conn.execSync(`PRAGMA key = "x'${key}'"`);
  conn.execSync(`
    CREATE TABLE IF NOT EXISTS kv (key TEXT PRIMARY KEY NOT NULL, value TEXT NOT NULL);
  `);
  db = conn;
  return conn;
}

/**
 * Opens the vault after the access code or biometrics. The access code is not needed here:
 * the database key is in the Keychain. (The web vault derives its key from the code.)
 */
export async function unlockVault(_pin?: string): Promise<void> {
  openVault();
}

/** The app locked itself again. Nothing to do here; the web vault forgets its key. */
export function lockVault(): void {}

/** A new access code. Nothing to do here: the database key does not depend on it. */
export async function setVaultPin(_pin: string): Promise<void> {}

/** Erases data left unused too long. Only the web demo does this; see vault.web.ts. */
export async function applyRetention(): Promise<boolean> {
  return false;
}

/** Small JSON documents in the encrypted database (profile, My Data sections). */
export const vaultKv = {
  get<T>(key: string): T | null {
    const row = openVault().getFirstSync<{ value: string }>('SELECT value FROM kv WHERE key = ?', key);
    return row ? (JSON.parse(row.value) as T) : null;
  },
  set(key: string, value: unknown) {
    openVault().runSync('INSERT OR REPLACE INTO kv (key, value) VALUES (?, ?)', key, JSON.stringify(value));
  },
};

/** Erases everything the app stored: database, secrets and preferences. */
export async function eraseAll(): Promise<void> {
  if (db) {
    db.closeSync();
    db = null;
  }
  try {
    SQLite.deleteDatabaseSync(DB_NAME);
  } catch {
    // Not created yet.
  }
  await Promise.all((Object.keys(K) as (keyof typeof K)[]).map((k) => secrets.remove(k)));
  Storage.clearSync();
}

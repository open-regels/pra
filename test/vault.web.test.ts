// The web demo's vault (plan phase 9): encrypted at rest, opened only with the access code,
// erased after the retention period.
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('expo-crypto', () => ({ getRandomBytes: (n: number) => crypto.getRandomValues(new Uint8Array(n)) }));
// In the browser bundle '../storage' is storage.web.ts; Node would pick the SQLite one.
vi.mock('../src/infra/storage', () => import('../src/infra/storage.web'));

class MemoryStorage {
  private m = new Map<string, string>();
  get length() {
    return this.m.size;
  }
  key = (i: number) => [...this.m.keys()][i] ?? null;
  getItem = (k: string) => this.m.get(k) ?? null;
  setItem = (k: string, v: string) => void this.m.set(k, String(v));
  removeItem = (k: string) => void this.m.delete(k);
  dump = () => [...this.m.entries()];
}

let ls: MemoryStorage;
async function load() {
  vi.resetModules();
  return import('../src/infra/security/vault.web');
}

beforeEach(() => {
  ls = new MemoryStorage();
  vi.stubGlobal('localStorage', ls);
});

describe('web vault', () => {
  it('keeps documents encrypted and opens them only with the right code', async () => {
    let v = await load();
    v.vaultKv.set('profile', { name: 'Bram' });
    await v.setVaultPin('12345');
    v.vaultKv.set('mydata', { woonplaats: 'Almere' });
    await new Promise((r) => setTimeout(r, 50));
    expect(JSON.stringify(ls.dump())).not.toMatch(/Bram|Almere/);

    v = await load(); // a reload: nothing in memory
    expect(() => v.vaultKv.get('profile')).toThrow(/locked/);
    await expect(v.unlockVault('99999')).rejects.toThrow();
    await v.unlockVault('12345');
    expect(v.vaultKv.get('profile')).toEqual({ name: 'Bram' });
    expect(v.vaultKv.get('mydata')).toEqual({ woonplaats: 'Almere' });
  });

  it('forgets the key when the app locks again', async () => {
    const v = await load();
    await v.setVaultPin('12345');
    v.vaultKv.set('profile', { name: 'Bram' });
    v.lockVault();
    expect(() => v.vaultKv.get('profile')).toThrow(/locked/);
    await v.unlockVault('12345');
    expect(v.vaultKv.get('profile')).toEqual({ name: 'Bram' });
  });

  it('erases everything after the retention period, and not before', async () => {
    const v = await load();
    await v.setVaultPin('12345');
    v.secrets.set('onboarded', '1');
    const day = 24 * 60 * 60 * 1000;
    expect(await v.applyRetention(Date.now() + (v.RETENTION_DAYS - 1) * day)).toBe(false);
    expect(ls.length).toBeGreaterThan(0);
    expect(await v.applyRetention(Date.now() + (v.RETENTION_DAYS + 1) * day)).toBe(true);
    expect(ls.length).toBe(0);
  });
});

// App lock session: whether onboarding is done, whether the app is locked, and the
// biometric and access-code checks. Locks at cold start and after time in the background.
import * as LocalAuthentication from 'expo-local-authentication';
import { useSyncExternalStore } from 'react';
import { AppState, type AppStateStatus } from 'react-native';

import {
  createVerifier,
  registerAttempt,
  verifyPin,
  type AttemptState,
  type PinVerifier,
} from '@/domain/security/pin';
import { chats } from '@/infra/assistant/chats';
import { bookmarks } from '@/infra/bookmarks';
import { prefs } from '@/infra/prefs';
import { myData } from '@/infra/mydata-store';
import { profile } from '@/infra/profile';
import Storage from 'expo-sqlite/kv-store';

import { eraseAll, openVault, randomBytes, secrets } from './vault';

/** PBKDF2 iterations for new codes. Measured on the simulator: see docs/security.md. */
const ITERATIONS = 10_000;
/** Lock again after this long in the background (plan §8). */
export const RELOCK_AFTER_MS = 60_000;

export type SessionState = {
  /** init() has run: secrets have been read (and leftovers from a previous install wiped). */
  ready: boolean;
  onboarded: boolean;
  locked: boolean;
  /** Hide the screen content: app switcher snapshot and while inactive. */
  covered: boolean;
};

// iOS keeps Keychain items after the app is deleted, but app storage is removed with it.
// No install marker in app storage means a fresh install: forget any old Keychain secrets.
const INSTALL_MARKER = 'pra.installed.v1';

let state: SessionState = { ready: false, onboarded: false, locked: true, covered: false };
const listeners = new Set<() => void>();
function update(patch: Partial<SessionState>) {
  state = { ...state, ...patch };
  listeners.forEach((l) => l());
}

let backgroundedAt: number | null = null;
function onAppState(s: AppStateStatus) {
  if (s === 'active') {
    const away = backgroundedAt === null ? 0 : Date.now() - backgroundedAt;
    backgroundedAt = null;
    update({ covered: false, locked: state.locked || (state.onboarded && away > RELOCK_AFTER_MS) });
  } else {
    if (s === 'background' && backgroundedAt === null) backgroundedAt = Date.now();
    update({ covered: true });
  }
}

let initialising: Promise<void> | null = null;
/**
 * Reads the session from the Keychain and starts watching the app state. Called once from
 * the root layout, not at import: Expo evaluates route modules in Node when exporting,
 * where there is no Keychain.
 */
export function initSession(): Promise<void> {
  initialising ??= (async () => {
    // Start clean on a fresh install, and whenever onboarding has not finished: before that
    // there is nothing to keep. The second case matters when the Keychain loses the app's
    // items but its files stay (a reinstall under another signing team, a backup restored
    // without this-device-only items): the database would be left without its key.
    const fresh = Storage.getItemSync(INSTALL_MARKER) !== '1';
    const onboarded = !fresh && secrets.get('onboarded') === '1';
    if (!onboarded) await eraseAll();
    AppState.addEventListener('change', onAppState);
    update({ ready: true, onboarded });
  })();
  return initialising;
}

function attempts(): AttemptState {
  const raw = secrets.get('attempts');
  return raw ? JSON.parse(raw) : { failures: 0, blockedUntil: 0 };
}

export type BiometricKind = 'face' | 'fingerprint' | 'iris' | null;

export const session = {
  get: () => state,
  subscribe(l: () => void) {
    listeners.add(l);
    return () => listeners.delete(l);
  },

  async setPin(pin: string) {
    const v = await createVerifier(pin, randomBytes(16), ITERATIONS);
    secrets.set('pin', JSON.stringify(v));
    secrets.set('attempts', JSON.stringify({ failures: 0, blockedUntil: 0 }));
  },

  /** Seconds left before another attempt is allowed. */
  blockedFor(): number {
    return Math.max(0, Math.ceil((attempts().blockedUntil - Date.now()) / 1000));
  },

  failures: (): number => attempts().failures,

  /** Checks the code. 'erased' means the tenth wrong code wiped the app. */
  async unlockWithPin(pin: string): Promise<'ok' | 'wrong' | 'blocked' | 'erased'> {
    if (this.blockedFor() > 0) return 'blocked';
    const raw = secrets.get('pin');
    if (!raw) return 'wrong';
    const verifier = JSON.parse(raw) as PinVerifier;
    const ok = await verifyPin(pin, verifier);
    const { state: next, erase } = registerAttempt(attempts(), ok, Date.now());
    if (erase) {
      await this.eraseAndRestart();
      return 'erased';
    }
    secrets.set('attempts', JSON.stringify(next));
    if (ok && verifier.iterations !== ITERATIONS) await this.setPin(pin); // re-hash at the current cost
    if (ok) this.unlocked();
    return ok ? 'ok' : 'wrong';
  },

  async biometricKind(): Promise<BiometricKind> {
    if (!(await LocalAuthentication.hasHardwareAsync()) || !(await LocalAuthentication.isEnrolledAsync())) return null;
    const types = await LocalAuthentication.supportedAuthenticationTypesAsync();
    if (types.includes(LocalAuthentication.AuthenticationType.FACIAL_RECOGNITION)) return 'face';
    if (types.includes(LocalAuthentication.AuthenticationType.FINGERPRINT)) return 'fingerprint';
    if (types.includes(LocalAuthentication.AuthenticationType.IRIS)) return 'iris';
    return null;
  },

  biometricsEnabled: () => secrets.get('biometrics') === '1',
  setBiometricsEnabled: (on: boolean) => secrets.set('biometrics', on ? '1' : '0'),

  /** Face ID / fingerprint. The access code stays the fallback, so the system passcode is not offered. */
  async unlockWithBiometrics(promptMessage: string, cancelLabel: string): Promise<boolean> {
    const r = await LocalAuthentication.authenticateAsync({ promptMessage, cancelLabel, disableDeviceFallback: true });
    if (r.success) this.unlocked();
    return r.success;
  },

  unlocked() {
    openVault();
    update({ locked: false });
  },

  completeOnboarding() {
    secrets.set('onboarded', '1');
    Storage.setItemSync(INSTALL_MARKER, '1');
    openVault();
    update({ onboarded: true, locked: false });
  },

  async eraseAndRestart() {
    await eraseAll();
    profile.reset();
    myData.reset();
    bookmarks.reset();
    chats.reset();
    prefs.set({ language: null, formOfAddress: 'informal' });
    update({ onboarded: false, locked: true });
  },
};

export function useSession(): SessionState {
  return useSyncExternalStore(session.subscribe, session.get, session.get);
}

# Security and privacy on the device

The PRA has no account and no login (plan §2, §8). It protects the data on the phone
with an access code, optionally Face ID or a fingerprint, and encrypted storage.
This page describes what phase 2 built, what it protects against, and what it doesn't.

## What is stored where

| Data | Where | Protection |
| --- | --- | --- |
| Profile (first name, data choice), later all of My Data | SQLite database `pra.db` | SQLCipher (AES-256), raw 256-bit key |
| Database key | iOS Keychain / Android Keystore via expo-secure-store | `WHEN_UNLOCKED_THIS_DEVICE_ONLY`: not in backups, not restorable to another device |
| Access-code verifier | Keychain | PBKDF2-SHA256, 16-byte random salt, 10,000 iterations; only the hash is stored |
| Failed attempts, lockout end time | Keychain | Survives killing the app, so the lockout can't be skipped by restarting it |
| Biometrics on/off, onboarding done | Keychain | |
| Language, form of address | kv-store (unencrypted SQLite) | Not personal data, and needed before unlocking |

`openVault()` refuses to open the database if `PRAGMA cipher_version` returns nothing,
that is, in a build without SQLCipher. Personal data is never written unencrypted.

## Access code

- 5 digits (`PIN_LENGTH`), like DigiD and most banking apps. Codes that are easy to
  guess are refused: all the same digit (`11111`) or a run (`12345`, `98765`).
- It is chosen twice at onboarding and cannot be skipped.
- Checking a code costs one PBKDF2 derivation, in JavaScript (@noble/hashes). Measured
  with the PBKDF2 check on the developer screen (Settings → For developers → Technical
  checks), iPhone 18 Pro simulator, Hermes, 12 December 2026: 30,000 → 1.39 s,
  60,000 → 2.77 s, 100,000 → 4.72 s, about 46 µs per iteration (Node: 60,000 → 38 ms).
  So `ITERATIONS` is 10,000, about 0.46 s per unlock. The verifier records its
  iteration count, and a correct code is re-hashed when the setting changes.
- Native PBKDF2 (CommonCrypto on iOS, `javax.crypto` on Android) would allow far more
  iterations in the same time. It comes with the key-wrapping upgrade below.
- The comparison is constant-time.

### Wrong codes

| Failures | Effect |
| --- | --- |
| 1–4 | none |
| 5 | wait 30 s |
| 6 | 60 s |
| 7 | 5 min |
| 8 | 15 min |
| 9 | 1 hour |
| 10 | everything is erased; the app starts at onboarding again |

The lock screen warns when 5 or fewer attempts remain. A correct code resets the count.

## Face ID and fingerprint

Offered at onboarding (and toggled in Settings → Security) when the device has
enrolled biometrics. `disableDeviceFallback` is set, so the fallback is the PRA's own
access code, not the phone's passcode. Biometrics only unlock the lock screen; they
don't unlock a key (see Limitations).

## When the app locks

- At every cold start.
- After more than 60 seconds in the background (`RELOCK_AFTER_MS`).
- While the app is inactive or in the app switcher, a privacy cover hides the screen,
  so the app-switcher snapshot shows no personal data.

The lock screen is an overlay on top of the navigation, so after unlocking the user is
back where they were.

## Erasing

"Code vergeten?" on the lock screen, and "Wis de app en begin opnieuw" in
Settings → Security, erase the database, all Keychain items and the preferences, and
return to onboarding. So do 10 wrong codes.

iOS keeps Keychain items after an app is deleted. On a fresh install there is no
install marker in app storage, so the app erases any leftover Keychain items before
it starts.

## Limitations

- **The database key does not depend on the access code.** The access code is checked
  by the app, which then opens the database with a key that is in the Keychain. Someone
  who can read the app's Keychain items on an unlocked phone (a jailbroken device,
  forensic tooling) can decrypt the data without the code. The upgrade path is to wrap
  the database key with a key derived from the code (and with a biometry-bound Keychain
  item for Face ID), which makes 10 attempts a cryptographic limit rather than an app
  rule. That is planned before real personal data is used (phase 8 at the latest).
- 5 digits is 100,000 combinations, and 10,000 JavaScript-speed iterations is a low cost
  per guess. That is fine with an attempt limit, but not against an offline attack on the
  verifier, which is another reason for the upgrade above (with native PBKDF2).
- No screenshot blocking on Android yet (`FLAG_SECURE`); comes with Android parity (phase 10).
- The unencrypted preferences reveal the chosen language and form of address.

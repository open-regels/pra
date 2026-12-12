// Full-screen lock over the app (plan §8). Rendered on top of the navigation, so the user
// returns to the same screen after unlocking. Face ID / fingerprint first when enabled,
// the access code always.
import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { MAX_ATTEMPTS, PIN_LENGTH } from '@/domain/security/pin';
import { useT } from '@/i18n';
import { session, type BiometricKind } from '@/infra/security/session';
import { Button, Notice, PinPad, Pictogram, Text } from '@/ui';
import { layout, role } from '@/ui/tokens';

export function LockScreen() {
  const { t } = useT();
  const insets = useSafeAreaInsets();
  const [value, setValue] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const [blocked, setBlocked] = useState(session.blockedFor());
  const [bio, setBio] = useState<BiometricKind>(null);
  const triedBio = useRef(false);

  const tryBiometrics = useCallback(async () => {
    await session.unlockWithBiometrics(t('lock.prompt'), t('lock.useCode'));
  }, [t]);

  useEffect(() => {
    if (!session.biometricsEnabled()) return;
    session.biometricKind().then((k) => {
      setBio(k);
      if (k && !triedBio.current) {
        triedBio.current = true;
        tryBiometrics();
      }
    });
  }, [tryBiometrics]);

  useEffect(() => {
    if (blocked <= 0) return;
    const id = setInterval(() => setBlocked(session.blockedFor()), 1000);
    return () => clearInterval(id);
  }, [blocked]);

  const onChange = async (v: string) => {
    setValue(v);
    if (v.length < PIN_LENGTH) return;
    const r = await session.unlockWithPin(v);
    setValue('');
    if (r === 'wrong') {
      const left = MAX_ATTEMPTS - session.failures();
      setMessage(`${t('lock.wrong')} ${left <= 5 ? t('lock.remaining', { count: left }) : ''}`.trim());
      setBlocked(session.blockedFor());
    } else if (r === 'blocked') {
      setBlocked(session.blockedFor());
    }
  };

  const forgot = () =>
    Alert.alert(t('lock.forgot'), t('lock.forgotBody'), [
      { text: t('lock.cancel'), style: 'cancel' },
      { text: t('lock.erase'), style: 'destructive', onPress: () => session.eraseAndRestart() },
    ]);

  return (
    <View style={[StyleSheet.absoluteFill, styles.page, { paddingTop: insets.top + 32, paddingBottom: insets.bottom + 16 }]} accessibilityViewIsModal>
      <View style={styles.top}>
        <Pictogram name="Gezicht" fallback="mood-smile" size={64} />
        <Text variant="h2" center>
          {t('lock.title')}
        </Text>
        {blocked > 0 ? <Notice icon="clock">{t('lock.blocked', { seconds: blocked })}</Notice> : message ? <Notice icon="alert-triangle">{message}</Notice> : null}
      </View>
      <PinPad
        length={PIN_LENGTH}
        value={value}
        onChange={onChange}
        disabled={blocked > 0}
        extraKey={bio ? { icon: bio === 'face' ? 'mood-smile' : 'lock', label: bio === 'face' ? t('lock.useFace') : t('lock.useFingerprint'), onPress: tryBiometrics } : undefined}
      />
      <Button label={t('lock.forgot')} appearance="subtle" onPress={forgot} style={{ alignSelf: 'center' }} />
    </View>
  );
}

/** Shown while the app is inactive or in the app switcher, so no personal data is visible. */
export function PrivacyCover() {
  return (
    <View style={[StyleSheet.absoluteFill, styles.cover]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Pictogram name="Gezicht" fallback="mood-smile" size={96} />
    </View>
  );
}

const styles = StyleSheet.create({
  page: { backgroundColor: role.page, paddingHorizontal: layout.gutter, justifyContent: 'space-between', zIndex: 100 },
  top: { alignItems: 'center', gap: 16 },
  cover: { backgroundColor: role.page, alignItems: 'center', justifyContent: 'center', zIndex: 200 },
});

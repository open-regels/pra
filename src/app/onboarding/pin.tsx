// Step 3: choose the access code (twice), then offer Face ID / fingerprint.
// This step cannot be skipped: the app always requires the code or biometrics.
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';

import { isTooSimple, PIN_LENGTH } from '@/domain/security/pin';
import { Step } from '@/features/onboarding/Step';
import { useT } from '@/i18n';
import { session, type BiometricKind } from '@/infra/security/session';
import { Button, Notice, PinPad, Text } from '@/ui';
import { role } from '@/ui/tokens';

type Phase = 'choose' | 'confirm' | 'saving' | 'biometrics';

export default function PinStep() {
  const { t } = useT();
  const quick = useLocalSearchParams<{ quick?: string }>().quick === '1';
  const [phase, setPhase] = useState<Phase>('choose');
  const [first, setFirst] = useState('');
  const [value, setValue] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [bio, setBio] = useState<BiometricKind>(null);

  useEffect(() => {
    session.biometricKind().then(setBio);
  }, []);

  const onChange = async (v: string) => {
    setValue(v);
    setError(null);
    if (v.length < PIN_LENGTH) return;
    if (phase === 'choose') {
      if (isTooSimple(v)) {
        setError(t('onboarding.pinTooSimple'));
        setValue('');
        return;
      }
      setFirst(v);
      setValue('');
      setPhase('confirm');
    } else if (phase === 'confirm') {
      if (v !== first) {
        setError(t('onboarding.pinMismatch'));
        setFirst('');
        setValue('');
        setPhase('choose');
        return;
      }
      setPhase('saving');
      await session.setPin(v);
      // The web demo's quick start on Bram (onboarding/index.web.tsx) needs only the code.
      if (quick) router.push('/onboarding/done');
      else if (bio) setPhase('biometrics');
      else router.push('/onboarding/data');
    }
  };

  if (phase === 'biometrics' && bio) {
    const face = bio === 'face';
    const done = (on: boolean) => {
      session.setBiometricsEnabled(on);
      router.push('/onboarding/data');
    };
    return (
      <Step
        step={3}
        title={face ? t('onboarding.bioTitleFace') : t('onboarding.bioTitleFingerprint')}
        intro={t('onboarding.bioBody')}
        actions={
          <>
            <Button label={face ? t('onboarding.bioEnableFace') : t('onboarding.bioEnableFingerprint')} onPress={() => done(true)} />
            <Button label={t('onboarding.bioSkip')} appearance="subtle" onPress={() => done(false)} />
          </>
        }
      />
    );
  }

  return (
    <Step step={3} title={phase === 'choose' ? t('onboarding.pinTitle') : t('onboarding.pinConfirmTitle')} intro={phase === 'choose' ? t('onboarding.pinBody') : undefined} actions={null}>
      {error && <Notice icon="alert-triangle">{error}</Notice>}
      <View style={{ paddingTop: 8 }}>
        <PinPad length={PIN_LENGTH} value={value} onChange={onChange} disabled={phase === 'saving'} />
      </View>
      {phase === 'saving' && (
        <Text variant="small" color={role.textSubtle} center>
          …
        </Text>
      )}
    </Step>
  );
}

import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { Step } from '@/features/onboarding/Step';
import { useT } from '@/i18n';
import { prefs, usePrefs, type FormOfAddress } from '@/infra/prefs';
import { profile } from '@/infra/profile';
import { Button, ChoiceChips, Text, TextField } from '@/ui';

export default function ProfileStep() {
  const { t } = useT();
  const p = usePrefs();
  const [name, setName] = useState(profile.get().name);

  const next = () => {
    profile.set({ name: name.trim() });
    router.push('/onboarding/pin');
  };

  return (
    <Step step={2} title={t('onboarding.profileTitle')} actions={<Button label={t('onboarding.next')} onPress={next} />}>
      <TextField
        label={t('onboarding.nameLabel')}
        placeholder={t('onboarding.namePlaceholder')}
        value={name}
        onChangeText={setName}
        autoCapitalize="words"
        autoComplete="given-name"
        textContentType="givenName"
        returnKeyType="next"
        onSubmitEditing={next}
      />
      <View style={{ gap: 8 }}>
        <Text variant="bodyBold">{t('onboarding.addressQuestion')}</Text>
        <ChoiceChips<FormOfAddress>
          label={t('onboarding.addressQuestion')}
          value={p.formOfAddress}
          onChange={(v) => prefs.set({ formOfAddress: v })}
          options={[
            { value: 'informal', label: t('settings.informal') },
            { value: 'formal', label: t('settings.formal') },
          ]}
        />
      </View>
    </Step>
  );
}

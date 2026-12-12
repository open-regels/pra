import Constants from 'expo-constants';
import { router } from 'expo-router';
import { View } from 'react-native';

import { LANGUAGES, REVIEWED, useT, type Language } from '@/i18n';
import nlStrings from '@/i18n/locales/nl';
import i18n from '@/i18n';
import { prefs, usePrefs, type FormOfAddress } from '@/infra/prefs';
import { ChoiceChips, Gutter, ListGroup, ListRow, Notice, Screen, Text } from '@/ui';

// Each language is named in itself, so people can find their own.
const endonym = (l: Language) => (i18n.getResource(l, 'translation', 'language.name') as string) ?? nlStrings.language.name;

export default function Settings() {
  const { t, language } = useT();
  const p = usePrefs();
  const soon = () => router.push('/assistant');

  return (
    <Screen title={t('settings.title')}>
      <Gutter>
        <Text variant="h1">{t('settings.title')}</Text>
      </Gutter>

      <Gutter gap={12}>
        <Text variant="h3">{t('settings.language')}</Text>
        <Text variant="small" color="#5B6E8A">
          {t('settings.languageHint')}
        </Text>
        <ChoiceChips
          label={t('settings.language')}
          value={(p.language ?? 'device') as Language | 'device'}
          onChange={(v) => prefs.set({ language: v === 'device' ? null : v })}
          options={[{ value: 'device' as const, label: t('settings.followDevice') }, ...LANGUAGES.map((l) => ({ value: l, label: endonym(l) }))]}
        />
        {!REVIEWED.includes(language) && <Notice>{t('settings.translationNotice')}</Notice>}
      </Gutter>

      <Gutter gap={12}>
        <Text variant="h3">{t('settings.formOfAddress')}</Text>
        <ChoiceChips<FormOfAddress>
          label={t('settings.formOfAddress')}
          value={p.formOfAddress}
          onChange={(v) => prefs.set({ formOfAddress: v })}
          options={[
            { value: 'informal', label: t('settings.informal') },
            { value: 'formal', label: t('settings.formal') },
          ]}
        />
      </Gutter>

      <Gutter>
        <ListGroup>
          <ListRow icon="id" label={t('settings.myData')} onPress={() => router.push('/mydata')} />
          <ListRow icon="accessible" label={t('settings.accessibility')} onPress={soon} />
          <ListRow icon="shield-lock" label={t('settings.security')} onPress={() => router.push('/settings/security')} />
          <ListRow icon="info-circle" label={t('settings.about')} value={`v${Constants.expoConfig?.version ?? ''}`} last />
        </ListGroup>
      </Gutter>

      <Gutter gap={12}>
        <Text variant="h3">{t('settings.developer')}</Text>
        <View>
          <ListGroup>
            <ListRow icon="code" label={t('settings.spikes')} onPress={() => router.push('/dev/spikes')} />
            <ListRow icon="list-check" label="Check uit Mijn gegevens (fase 4)" onPress={() => router.push('/dev/check')} />
            <ListRow icon="messages" label="Assistent: evaluatie (fase 7)" onPress={() => router.push('/dev/assistant')} />
            <ListRow icon="layout-grid" label={t('settings.designSystem')} onPress={() => router.push('/dev/design')} last />
          </ListGroup>
        </View>
      </Gutter>
    </Screen>
  );
}

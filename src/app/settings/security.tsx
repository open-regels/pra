import { useEffect, useState } from 'react';
import { Platform, Switch, View } from 'react-native';

import { useT } from '@/i18n';
import { session, type BiometricKind } from '@/infra/security/session';
import { Button, Gutter, ListGroup, Notice, Screen, Text, confirmDestructive } from '@/ui';
import { role } from '@/ui/tokens';

export default function SecuritySettings() {
  const { t } = useT();
  const [bio, setBio] = useState<BiometricKind>(null);
  const [enabled, setEnabled] = useState(session.biometricsEnabled());

  useEffect(() => {
    session.biometricKind().then(setBio);
  }, []);

  const erase = () =>
    confirmDestructive({ title: t('lock.erase'), message: t('lock.forgotBody'), cancel: t('lock.cancel'), confirm: t('lock.erase'), onConfirm: () => session.eraseAndRestart() });

  return (
    <Screen title={t('settings.security')} back>
      <Gutter>
        <Text variant="h1">{t('settings.security')}</Text>
        <Text variant="body">{t('onboarding.pinBody')}</Text>
      </Gutter>
      {Platform.OS === 'web' && (
        <Gutter>
          <Notice icon="alert-triangle">{t('webDemo.security')}</Notice>
          <Text variant="h3">{t('webDemo.retentionTitle')}</Text>
          <Text variant="body">{t('webDemo.retention')}</Text>
        </Gutter>
      )}
      {bio && (
        <Gutter>
          <ListGroup>
            <View style={{ flexDirection: 'row', alignItems: 'center', padding: 16, gap: 12 }}>
              <Text variant="bodyBold" color={role.heading} style={{ flex: 1 }}>
                {bio === 'face' ? t('onboarding.bioEnableFace') : t('onboarding.bioEnableFingerprint')}
              </Text>
              <Switch
                value={enabled}
                trackColor={{ true: role.accent }}
                onValueChange={(on) => {
                  session.setBiometricsEnabled(on);
                  setEnabled(on);
                }}
              />
            </View>
          </ListGroup>
        </Gutter>
      )}
      <Gutter>
        <Button label={t('lock.erase')} appearance="secondary" icon="alert-triangle" onPress={erase} />
      </Gutter>
    </Screen>
  );
}

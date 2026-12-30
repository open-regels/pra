import '@/i18n';

import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { View } from 'react-native';

import { LockScreen, PrivacyCover } from '@/features/lock/LockScreen';
import { initSession, useSession } from '@/infra/security/session';
import { useAppFonts } from '@/ui';
import { role } from '@/ui/tokens';

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const fontsReady = useAppFonts();
  const { ready: sessionReady, onboarded, locked, covered } = useSession();
  const ready = fontsReady && sessionReady;
  useEffect(() => {
    initSession();
  }, []);
  useEffect(() => {
    if (ready) SplashScreen.hideAsync();
  }, [ready]);
  if (!ready) return null;

  return (
    <View style={{ flex: 1 }}>
      <StatusBar style="dark" />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: role.page } }}>
        <Stack.Protected guard={!onboarded}>
          <Stack.Screen name="onboarding" />
        </Stack.Protected>
        <Stack.Protected guard={onboarded}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="assistant" options={{ presentation: 'modal' }} />
          <Stack.Screen name="settings/security" />
          <Stack.Screen name="mydata/index" />
          <Stack.Screen name="mydata/regelingen" />
          <Stack.Screen name="mydata/regeling/[id]" />
          <Stack.Screen name="mydata/[section]" />
          <Stack.Screen name="mydata/income/[id]" />
          <Stack.Screen name="mydata/demo" />
          <Stack.Screen name="regeling/[id]/index" />
          <Stack.Screen name="regeling/[id]/uitkomst" />
          <Stack.Screen name="regeling/[id]/onderbouwing" options={{ presentation: 'modal' }} />
          <Stack.Screen name="themas/index" />
          <Stack.Screen name="themas/[id]" />
          <Stack.Screen name="levensgebeurtenissen/index" />
          <Stack.Screen name="levensgebeurtenissen/[id]" />
          <Stack.Screen name="dev/spikes" />
          <Stack.Screen name="dev/design" />
          <Stack.Screen name="dev/check" />
          <Stack.Screen name="dev/assistant" />
        </Stack.Protected>
      </Stack>
      {onboarded && locked && <LockScreen />}
      {covered && <PrivacyCover />}
    </View>
  );
}

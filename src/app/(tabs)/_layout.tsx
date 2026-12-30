import { Tabs } from 'expo-router';

import { useT } from '@/i18n';
import { TabBar, type IconName } from '@/ui';

// Tabs of the 2024 functional design: Dashboard, Mijn Regelingen, Instellingen.
// `tabIcon` is read by our TabBar; it is not a React Navigation option.
const icon = (tabIcon: IconName) => ({ tabIcon }) as object;

export default function TabsLayout() {
  const { t } = useT();
  return (
    <Tabs tabBar={(props) => <TabBar {...props} />} screenOptions={{ headerShown: false }}>
      <Tabs.Screen name="index" options={{ title: t('tabs.dashboard'), ...icon('layout-grid') }} />
      <Tabs.Screen name="regelingen" options={{ title: t('tabs.regulations'), ...icon('list-check') }} />
      <Tabs.Screen name="instellingen" options={{ title: t('tabs.settings'), ...icon('settings') }} />
    </Tabs>
  );
}

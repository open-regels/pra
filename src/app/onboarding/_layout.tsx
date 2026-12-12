import { Stack } from 'expo-router';

import { role } from '@/ui/tokens';

// First use only (2024 functional design, ch. 1–3): info carousel, then a four-step wizard
// (language; name and form of address; access code; data), then "Gelukt!".
export default function OnboardingLayout() {
  return <Stack screenOptions={{ headerShown: false, gestureEnabled: false, contentStyle: { backgroundColor: role.page } }} />;
}

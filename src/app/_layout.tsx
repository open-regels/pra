import { Stack } from 'expo-router';

// Phase 0: a single stack around the spike screen. The real navigation arrives in phase 1.
export default function RootLayout() {
  return <Stack screenOptions={{ title: 'PRA · fase 0' }} />;
}

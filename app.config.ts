// app.json holds the app's configuration. This file adds one thing at build time: the path
// of the web demo on GitHub Pages (plan phase 9), e.g. EXPO_PUBLIC_WEB_BASE_URL=/pra/demo.
// The phone apps do not use it.
import type { ConfigContext, ExpoConfig } from 'expo/config';

export default ({ config }: ConfigContext): ExpoConfig => {
  const baseUrl = process.env.EXPO_PUBLIC_WEB_BASE_URL;
  return {
    ...(config as ExpoConfig),
    experiments: { ...config.experiments, ...(baseUrl ? { baseUrl } : {}) },
  };
};

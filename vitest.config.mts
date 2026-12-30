import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

// Same alias as tsconfig's "@/*", so domain and infra modules load in Node as in the app.
export default defineConfig({
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
});

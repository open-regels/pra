// Vitest (Vite) expands import.meta.glob at transform time; the app's tsconfig has no Vite
// types, so the one signature the tests use is declared here.
declare module '*?raw' {
  const text: string;
  export default text;
}

interface ImportMeta {
  glob<T = unknown>(pattern: string, options: { eager: true; import?: string }): Record<string, T>;
}

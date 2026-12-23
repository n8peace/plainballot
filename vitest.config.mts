import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

// The same "@/" shortcut as tsconfig.json, so tests can render the site's own components.
export default defineConfig({
  resolve: { alias: { '@': fileURLToPath(new URL('.', import.meta.url)).replace(/\/$/, '') } },
});

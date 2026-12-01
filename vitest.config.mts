import { defineConfig } from 'vitest/config';
import { fileURLToPath } from 'node:url';

export default defineConfig({
  resolve: {
    alias: {
      '@nailcue/core': fileURLToPath(new URL('./core/src/index.ts', import.meta.url)),
    },
  },
  test: {
    environment: 'node',
    include: ['core/tests/**/*.test.ts', 'electron/**/*.test.ts', 'ui/src/**/*.test.ts', 'scripts/**/*.test.mjs'],
  },
});

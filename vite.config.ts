import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

// base './' lets the build run from any folder, including GitHub Pages.
export default defineConfig({
  base: './',
  plugins: [react()],
  build: { outDir: 'dist' },
  test: {
    environment: 'node',
    include: ['test/**/*.test.ts', 'server/test/**/*.test.ts', 'recorder/test/**/*.test.ts'],
    // Stops every connection that leaves this computer, and fails the run if there was one.
    setupFiles: ['server/test/setup.ts'],
    // Some tests start the server as a second program. On a busy computer that takes a while.
    testTimeout: 30_000,
    // The server and the page's rules. The browser tests cover the screens.
    coverage: {
      provider: 'v8',
      include: ['server/**/*.ts', 'src/words.ts'],
      // The entry runs as a process of its own in the tests, where nothing can count its lines.
      exclude: ['server/copied/**', 'server/test/**', 'server/stdio.ts'],
      reporter: ['text'],
      thresholds: { lines: 90, branches: 85 },
    },
  },
});

/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    // Forward API calls to the backend during development.
    proxy: { '/api': 'http://localhost:4000' },
  },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./src/test/setup.ts'],
    // Dates in tests are written in UTC; run in UTC so datetime inputs match.
    env: { TZ: 'UTC' },
    css: true,
    passWithNoTests: true,
    coverage: {
      include: ['src/**/*.{ts,tsx}'],
      exclude: ['src/main.tsx', 'src/test/**'],
      // The suite must keep every coverage metric at 95% or more.
      thresholds: { statements: 95, branches: 95, functions: 95, lines: 95 },
    },
  },
});

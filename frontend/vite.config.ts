import { createRequire } from 'node:module';
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ mode }) => {
  const require = createRequire(import.meta.url);
  const env = loadEnv(mode, '..', '');

  return {
    plugins: [react()],
    envDir: '..',
    define:
      mode === 'test' ? { 'import.meta.env.VITE_DEMO_MODE': JSON.stringify('true') } : undefined,
    server: {
      proxy: { '/api': `http://127.0.0.1:${env.BACKEND_PORT || 3000}` },
      port: Number(env.FRONTEND_PORT || 5173),
    },
    test: {
      alias: {
        '@testing-library/react': require.resolve('@testing-library/react'),
      },
      environment: 'jsdom',
      maxWorkers: 3,
      setupFiles: ['./src/test/setup.ts'],
      testTimeout: 15_000,
      coverage: {
        provider: 'v8',
        reporter: ['text', 'json-summary', 'html'],
        reportsDirectory: 'coverage',
        include: [
          'src/App.tsx',
          'src/adminMovies.js',
          'src/utils/**/*.ts',
          'src/hooks/**/*.ts',
          'src/api/**/*.ts',
          'src/components/**/*.tsx',
          'src/data/**/*.ts',
          'src/views/**/*.tsx',
        ],
        exclude: ['src/**/*.test.{ts,tsx}'],
        thresholds: {
          lines: 80,
          functions: 80,
          branches: 70,
          statements: 80,
        },
      },
    },
  };
});

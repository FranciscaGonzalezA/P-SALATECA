import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
    maxWorkers: 3,
    testTimeout: 15000,
    setupFiles: ['./src/test/setup.ts'],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json-summary', 'html'],
      reportsDirectory: 'coverage',
      include: [
        'src/app.ts',
        'src/routes/**/*.{js,ts}',
        'src/modules/**/*.{js,ts}',
        'src/middleware/**/*.ts',
      ],
      exclude: ['src/**/*.test.ts', 'src/**/*.types.*', 'src/**/*.d.ts'],
      thresholds: {
        lines: 80,
        functions: 80,
        branches: 75,
        statements: 80,
      },
    },
  },
});

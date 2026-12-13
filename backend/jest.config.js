/** @type {import('jest').Config} */
module.exports = {
  preset: 'ts-jest',
  testEnvironment: 'node',
  roots: ['<rootDir>/test'],
  setupFiles: ['<rootDir>/test/setupEnv.ts'],
  // Tests share one real Postgres database, so run them one file at a time.
  maxWorkers: 1,
  passWithNoTests: true,
  collectCoverageFrom: ['src/**/*.ts', '!src/server.ts', '!src/db/runMigrations.ts', '!src/db/seed.ts', '!src/db/seedDemoEvents.ts'],
  // The suite must keep every coverage metric at 95% or more.
  coverageThreshold: { global: { statements: 95, branches: 95, functions: 95, lines: 95 } },
};

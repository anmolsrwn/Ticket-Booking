/** @type {import('jest').Config} */
module.exports = {
  preset: 'ts-jest',
  testEnvironment: 'node',
  roots: ['<rootDir>/test'],
  setupFiles: ['<rootDir>/test/setupEnv.ts'],
  // Tests share one real Postgres database, so run them one file at a time.
  maxWorkers: 1,
  passWithNoTests: true,
  collectCoverageFrom: ['src/**/*.ts', '!src/server.ts'],
};

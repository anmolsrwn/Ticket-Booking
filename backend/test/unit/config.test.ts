/** Loads src/config fresh, with the given environment, then restores the real one. */
function loadConfig(env: Record<string, string | undefined>, envFileExists = false) {
  const saved = { ...process.env };
  const loadEnvFile = jest.spyOn(process, 'loadEnvFile').mockImplementation(() => undefined);
  Object.assign(process.env, env);
  for (const [key, value] of Object.entries(env)) if (value === undefined) delete process.env[key];

  try {
    let config: unknown;
    jest.isolateModules(() => {
      jest.doMock('node:fs', () => ({ ...jest.requireActual('node:fs'), existsSync: () => envFileExists }));
      config = require('../../src/config').config;
    });
    return { config, envFileLoads: loadEnvFile.mock.calls.map((call) => call[0]) };
  } finally {
    process.env = saved;
    jest.dontMock('node:fs');
    loadEnvFile.mockRestore();
  }
}

describe('config', () => {
  it('reads settings from the environment, with defaults', () => {
    const { config } = loadConfig({ PORT: undefined, JWT_EXPIRES_IN: undefined, BCRYPT_ROUNDS: undefined });

    expect(config).toMatchObject({ port: 4000, jwtExpiresIn: '24h', bcryptRounds: 10, jwtSecret: 'test-secret' });
  });

  it('reads the Google client ID, and leaves Google sign-in off without one', () => {
    expect(loadConfig({ GOOGLE_CLIENT_ID: 'abc.apps.googleusercontent.com' }).config).toMatchObject({
      googleClientId: 'abc.apps.googleusercontent.com',
    });
    expect(loadConfig({ GOOGLE_CLIENT_ID: undefined }).config).toMatchObject({ googleClientId: undefined });
  });

  it('fails fast when a required variable is missing', () => {
    expect(() => loadConfig({ JWT_SECRET: undefined })).toThrow('Missing required environment variable JWT_SECRET');
  });

  it('loads backend/.env outside tests when the file exists', () => {
    const { envFileLoads } = loadConfig({ NODE_ENV: 'development' }, true);

    expect(envFileLoads).toEqual([expect.stringMatching(/backend[\\/]\.env$/)]);
  });

  it('never loads .env during tests', () => {
    const { envFileLoads } = loadConfig({}, true);

    expect(envFileLoads).toEqual([]);
  });
});

/**
 * Runs before every test file. Points the app at the dedicated test database
 * (booking_test) so tests never touch booking_dev.
 */
process.env.NODE_ENV = 'test';
process.env.DATABASE_URL =
  process.env.TEST_DATABASE_URL ?? 'postgres://booking:booking@localhost:5432/booking_test';
process.env.JWT_SECRET = 'test-secret';
// Fast hashing keeps the suite quick; production uses the default cost.
process.env.BCRYPT_ROUNDS = '4';
// Google sign-in is switched on in tests; the token check itself is mocked.
process.env.GOOGLE_CLIENT_ID = 'test-client-id.apps.googleusercontent.com';

import { isForeignKeyViolation, isUniqueViolation } from '../../src/db/errors';

describe('Postgres error helpers', () => {
  const unique = { code: '23505', constraint: 'events_code_key' };
  const foreignKey = { code: '23503', constraint: 'bookings_user_id_fkey' };

  it.each([null, undefined, 'boom', 42, new Error('plain')])('treat %p as neither kind of violation', (error) => {
    expect(isUniqueViolation(error, 'events_code_key')).toBe(false);
    expect(isForeignKeyViolation(error, 'bookings_user_id_fkey')).toBe(false);
  });

  it('match only the right code and constraint', () => {
    expect(isUniqueViolation(unique, 'events_code_key')).toBe(true);
    expect(isUniqueViolation(unique, 'users_email_key')).toBe(false);
    expect(isUniqueViolation(foreignKey, 'bookings_user_id_fkey')).toBe(false);

    expect(isForeignKeyViolation(foreignKey, 'bookings_user_id_fkey')).toBe(true);
    expect(isForeignKeyViolation(foreignKey, 'bookings_event_id_fkey')).toBe(false);
    expect(isForeignKeyViolation(unique, 'events_code_key')).toBe(false);
  });
});

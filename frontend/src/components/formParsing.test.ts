import { toEventInput } from './EventFormModal';
import { toSearch } from './SearchForm';

const NOW = Date.parse('2030-01-01T00:00:00Z');
const valid = {
  code: ' rock-1 ',
  name: ' Rock Night ',
  venue: ' Arena ',
  category: 'concert' as const,
  startsAt: '2030-02-01T19:30',
  price: '49.99',
  seats: '100',
};

describe('toEventInput', () => {
  it('trims, uppercases the code and converts price to cents', () => {
    const result = toEventInput(valid, NOW);

    expect(result).toEqual({
      input: {
        code: 'ROCK-1',
        name: 'Rock Night',
        venue: 'Arena',
        category: 'concert',
        startsAt: new Date('2030-02-01T19:30').toISOString(),
        ticketPriceCents: 4999,
        seatsAvailable: 100,
      },
    });
  });

  it('reports every invalid field at once', () => {
    const result = toEventInput(
      { ...valid, code: 'bad code!', name: ' ', venue: '', startsAt: '', price: 'free', seats: '-3' },
      NOW,
    );

    expect('errors' in result && Object.keys(result.errors).sort()).toEqual(
      ['code', 'name', 'price', 'seats', 'startsAt', 'venue'].sort(),
    );
  });

  it.each([
    ['an unparseable date', 'not-a-date', 'Choose a start date and time'],
    ['a date in the past', '2029-12-31T23:00', 'Start time must be in the future'],
  ])('rejects %s', (_label, startsAt, message) => {
    const result = toEventInput({ ...valid, startsAt }, NOW);

    expect(result).toEqual({ errors: { startsAt: message } });
  });

  it('accepts zero seats and a zero price', () => {
    const result = toEventInput({ ...valid, price: '0', seats: '0' }, NOW);

    expect(result).toMatchObject({ input: { ticketPriceCents: 0, seatsAvailable: 0 } });
  });
});

describe('toSearch', () => {
  const empty = { name: '', venue: '', category: '', from: '', to: '', minPrice: '', maxPrice: '' };

  it('returns an empty search for an empty form', () => {
    expect(toSearch(empty)).toEqual({ search: {} });
  });

  it('includes only filled-in fields, with prices in cents', () => {
    expect(
      toSearch({ ...empty, name: ' rock ', venue: ' arena ', category: 'concert', from: '2030-01-01', to: '2030-02-01', minPrice: '10', maxPrice: '25.50' }),
    ).toEqual({
      search: { name: 'rock', venue: 'arena', category: 'concert', from: '2030-01-01', to: '2030-02-01', minPrice: 1000, maxPrice: 2550 },
    });
  });

  it('rejects unreadable prices', () => {
    expect(toSearch({ ...empty, minPrice: 'cheap', maxPrice: 'lots' })).toEqual({
      errors: { minPrice: 'Enter a price like 25 or 25.50', maxPrice: 'Enter a price like 25 or 25.50' },
    });
  });

  it('rejects a max price below the min price', () => {
    expect(toSearch({ ...empty, minPrice: '50', maxPrice: '10' })).toEqual({
      errors: { maxPrice: 'Max price must be at least the min price' },
    });
  });

  it('rejects an end date before the start date', () => {
    expect(toSearch({ ...empty, from: '2030-02-01', to: '2030-01-01' })).toEqual({
      errors: { to: 'End date must be on or after the start date' },
    });
  });

  it('allows a min price of zero', () => {
    expect(toSearch({ ...empty, minPrice: '0' })).toEqual({ search: { minPrice: 0 } });
  });
});

import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { server } from '../test/server';
import { renderApp, signIn } from '../test/renderApp';
import { apiError, makeEvent } from '../test/fixtures';
import type { Event } from '../api/types';

const rock = makeEvent();
const summit = makeEvent({
  id: 'e-2',
  code: 'DEV-2099',
  name: 'Dev Summit',
  venue: 'Expo Hall',
  category: 'conference',
  ticketPriceCents: 15000,
  seatsAvailable: 3,
});
const soldOut = makeEvent({ id: 'e-3', code: 'FINAL', name: 'Cup Final', category: 'sports', seatsAvailable: 0 });

function mockList(events: Event[]) {
  server.use(http.get('/api/events', () => HttpResponse.json({ events })));
}

/** Mocks search and returns the query strings it received, newest last. */
function mockSearch(events: Event[]) {
  const queries: URLSearchParams[] = [];
  server.use(
    http.get('/api/events/search', ({ request }) => {
      queries.push(new URL(request.url).searchParams);
      return HttpResponse.json({ events });
    }),
  );
  return queries;
}

function card(name: string) {
  return screen.getByRole('article', { name });
}

beforeEach(() => signIn());

describe('upcoming events', () => {
  it('lists each event with its venue, category, date, price and seats left', async () => {
    mockList([rock, summit]);
    renderApp('/');

    const first = await screen.findByRole('article', { name: 'Rock Night' });
    expect(first).toHaveTextContent('City Arena');
    expect(first).toHaveTextContent(/concert/i);
    expect(first).toHaveTextContent('$49.99');
    expect(first).toHaveTextContent('200 seats left');
    expect(within(first).getByText((_, el) => el?.tagName === 'TIME')).toHaveAttribute('datetime', rock.startsAt);

    expect(card('Dev Summit')).toHaveTextContent('$150.00');
    expect(card('Dev Summit')).toHaveTextContent('3 seats left');
  });

  it('keeps the order the server sends (soonest first)', async () => {
    mockList([summit, rock]);
    renderApp('/');
    await screen.findByRole('article', { name: 'Dev Summit' });
    const names = screen.getAllByRole('article').map((a) => within(a).getByRole('heading').textContent);
    expect(names).toEqual(['Dev Summit', 'Rock Night']);
  });

  it('marks a sold out event', async () => {
    mockList([soldOut]);
    renderApp('/');
    expect(await screen.findByRole('article', { name: 'Cup Final' })).toHaveTextContent(/sold out/i);
  });

  it('uses the singular for one seat', async () => {
    mockList([makeEvent({ seatsAvailable: 1 })]);
    renderApp('/');
    expect(await screen.findByRole('article', { name: 'Rock Night' })).toHaveTextContent('1 seat left');
  });

  it('shows a loading message, then an empty state', async () => {
    mockList([]);
    renderApp('/');
    expect(screen.getByText(/loading events/i)).toBeInTheDocument();
    expect(await screen.findByText(/no upcoming events/i)).toBeInTheDocument();
  });

  it('shows an error and retries', async () => {
    server.use(
      http.get('/api/events', () => HttpResponse.json(apiError('INTERNAL_ERROR', 'Unexpected server error'), { status: 500 }), {
        once: true,
      }),
    );
    mockList([rock]);
    renderApp('/');

    expect(await screen.findByRole('alert')).toHaveTextContent('Unexpected server error');
    await userEvent.click(screen.getByRole('button', { name: /try again/i }));
    expect(await screen.findByRole('article', { name: 'Rock Night' })).toBeInTheDocument();
  });
});

describe('searching events', () => {
  it('sends every filled field, with prices in cents, and shows the matches', async () => {
    mockList([rock, summit]);
    const queries = mockSearch([rock]);
    renderApp('/');
    await screen.findByRole('article', { name: 'Dev Summit' });

    await userEvent.type(screen.getByLabelText(/^name/i), 'rock');
    await userEvent.selectOptions(screen.getByLabelText(/category/i), 'concert');
    await userEvent.type(screen.getByLabelText(/^from/i), '2099-03-01');
    await userEvent.type(screen.getByLabelText(/^to/i), '2099-03-31');
    await userEvent.type(screen.getByLabelText(/min price/i), '10');
    await userEvent.type(screen.getByLabelText(/max price/i), '49.99');
    await userEvent.click(screen.getByRole('button', { name: /search/i }));

    await waitFor(() => expect(screen.queryByRole('article', { name: 'Dev Summit' })).not.toBeInTheDocument());
    expect(card('Rock Night')).toBeInTheDocument();
    expect(Object.fromEntries(queries[0])).toEqual({
      name: 'rock',
      category: 'concert',
      from: '2099-03-01',
      to: '2099-03-31',
      minPrice: '1000',
      maxPrice: '4999',
    });
  });

  it('searches by venue alone', async () => {
    mockList([rock]);
    const queries = mockSearch([rock]);
    renderApp('/');
    await screen.findByRole('article', { name: 'Rock Night' });

    await userEvent.type(screen.getByLabelText(/venue/i), '  arena ');
    await userEvent.click(screen.getByRole('button', { name: /search/i }));

    await waitFor(() => expect(queries).toHaveLength(1));
    expect(Object.fromEntries(queries[0])).toEqual({ venue: 'arena' });
  });

  it('says when nothing matches', async () => {
    mockList([rock]);
    mockSearch([]);
    renderApp('/');
    await screen.findByRole('article', { name: 'Rock Night' });

    await userEvent.type(screen.getByLabelText(/^name/i), 'opera');
    await userEvent.click(screen.getByRole('button', { name: /search/i }));

    expect(await screen.findByText(/no events match your search/i)).toBeInTheDocument();
  });

  it('checks prices and ranges before searching', async () => {
    mockList([rock]);
    renderApp('/');
    await screen.findByRole('article', { name: 'Rock Night' });

    await userEvent.type(screen.getByLabelText(/min price/i), 'abc');
    await userEvent.click(screen.getByRole('button', { name: /search/i }));
    expect(screen.getByText(/enter a price like 25 or 25\.50/i)).toBeInTheDocument();

    await userEvent.clear(screen.getByLabelText(/min price/i));
    await userEvent.type(screen.getByLabelText(/min price/i), '50');
    await userEvent.type(screen.getByLabelText(/max price/i), '10');
    await userEvent.type(screen.getByLabelText(/^from/i), '2099-05-01');
    await userEvent.type(screen.getByLabelText(/^to/i), '2099-04-01');
    await userEvent.click(screen.getByRole('button', { name: /search/i }));
    expect(screen.getByText(/max price must be at least the min price/i)).toBeInTheDocument();
    expect(screen.getByText(/end date must be on or after the start date/i)).toBeInTheDocument();
  });

  it('shows a validation error from the server', async () => {
    mockList([rock]);
    server.use(
      http.get('/api/events/search', () =>
        HttpResponse.json(apiError('VALIDATION_ERROR', 'Invalid search'), { status: 400 }),
      ),
    );
    renderApp('/');
    await screen.findByRole('article', { name: 'Rock Night' });

    await userEvent.type(screen.getByLabelText(/^name/i), 'x');
    await userEvent.click(screen.getByRole('button', { name: /search/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Invalid search');
  });

  it('clears the filters and shows all upcoming events again', async () => {
    mockList([rock, summit]);
    mockSearch([rock]);
    renderApp('/');
    await screen.findByRole('article', { name: 'Dev Summit' });

    await userEvent.type(screen.getByLabelText(/^name/i), 'rock');
    await userEvent.click(screen.getByRole('button', { name: /search/i }));
    await waitFor(() => expect(screen.queryByRole('article', { name: 'Dev Summit' })).not.toBeInTheDocument());

    await userEvent.click(screen.getByRole('button', { name: /clear/i }));

    expect(await screen.findByRole('article', { name: 'Dev Summit' })).toBeInTheDocument();
    expect(screen.getByLabelText(/^name/i)).toHaveValue('');
  });
});

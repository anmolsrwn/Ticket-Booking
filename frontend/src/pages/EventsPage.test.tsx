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
    renderApp('/events');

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
    renderApp('/events');
    await screen.findByRole('article', { name: 'Dev Summit' });
    const names = screen.getAllByRole('article').map((a) => within(a).getByRole('heading').textContent);
    expect(names).toEqual(['Dev Summit', 'Rock Night']);
  });

  it('marks a sold out event', async () => {
    mockList([soldOut]);
    renderApp('/events');
    expect(await screen.findByRole('article', { name: 'Cup Final' })).toHaveTextContent(/sold out/i);
  });

  it('uses the singular for one seat', async () => {
    mockList([makeEvent({ seatsAvailable: 1 })]);
    renderApp('/events');
    expect(await screen.findByRole('article', { name: 'Rock Night' })).toHaveTextContent('1 seat left');
  });

  it('shows a loading message, then an empty state', async () => {
    mockList([]);
    renderApp('/events');
    expect(screen.getByText(/loading events/i)).toBeInTheDocument();
    expect(await screen.findByText(/no upcoming events/i)).toBeInTheDocument();
  });

  it('shows an error and retries', async () => {
    mockList([rock]);
    server.use(
      http.get('/api/events', () => HttpResponse.json(apiError('INTERNAL_ERROR', 'Unexpected server error'), { status: 500 }), {
        once: true,
      }),
    );
    renderApp('/events');

    expect(await screen.findByRole('alert')).toHaveTextContent('Unexpected server error');
    await userEvent.click(screen.getByRole('button', { name: /try again/i }));
    expect(await screen.findByRole('article', { name: 'Rock Night' })).toBeInTheDocument();
  });
});

const searchBox = () => screen.getByLabelText(/^search$/i);
const openFilters = () => userEvent.click(screen.getByRole('button', { name: /filters/i }));

describe('searching events', () => {
  it('has one search box, with dates and prices behind Filters', async () => {
    mockList([rock]);
    renderApp('/events');
    await screen.findByRole('article', { name: 'Rock Night' });

    expect(searchBox()).toBeInTheDocument();
    expect(screen.queryByLabelText(/venue/i)).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/category/i)).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/min price/i)).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /filters/i })).toHaveAttribute('aria-expanded', 'false');

    await openFilters();
    expect(screen.getByRole('button', { name: /filters/i })).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByLabelText(/^from/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/max price/i)).toBeInTheDocument();
  });

  it('sends the search text and every filter, with prices in cents, and shows the matches', async () => {
    mockList([rock, summit]);
    const queries = mockSearch([rock]);
    renderApp('/events');
    await screen.findByRole('article', { name: 'Dev Summit' });

    await userEvent.type(searchBox(), '  concerts ');
    await openFilters();
    await userEvent.type(screen.getByLabelText(/^from/i), '2099-03-01');
    await userEvent.type(screen.getByLabelText(/^to/i), '2099-03-31');
    await userEvent.type(screen.getByLabelText(/min price/i), '10');
    await userEvent.type(screen.getByLabelText(/max price/i), '49.99');
    await userEvent.click(screen.getByRole('button', { name: /^search$/i }));

    await waitFor(() => expect(screen.queryByRole('article', { name: 'Dev Summit' })).not.toBeInTheDocument());
    expect(card('Rock Night')).toBeInTheDocument();
    expect(Object.fromEntries(queries[0])).toEqual({ q: 'concerts', from: '2099-03-01', to: '2099-03-31', minPrice: '1000', maxPrice: '4999' });
  });

  it('says when nothing matches', async () => {
    mockList([rock]);
    mockSearch([]);
    renderApp('/events');
    await screen.findByRole('article', { name: 'Rock Night' });

    await userEvent.type(searchBox(), 'opera');
    await userEvent.click(screen.getByRole('button', { name: /^search$/i }));

    expect(await screen.findByText(/no events match your search/i)).toBeInTheDocument();
  });

  it('checks prices and ranges before searching, opening the filters to show what is wrong', async () => {
    mockList([rock]);
    renderApp('/events');
    await screen.findByRole('article', { name: 'Rock Night' });

    await openFilters();
    await userEvent.type(screen.getByLabelText(/min price/i), 'abc');
    await openFilters();
    await userEvent.click(screen.getByRole('button', { name: /^search$/i }));
    expect(screen.getByText(/enter a price like 25 or 25\.50/i)).toBeInTheDocument();

    await userEvent.clear(screen.getByLabelText(/min price/i));
    await userEvent.type(screen.getByLabelText(/min price/i), '50');
    await userEvent.type(screen.getByLabelText(/max price/i), '10');
    await userEvent.type(screen.getByLabelText(/^from/i), '2099-05-01');
    await userEvent.type(screen.getByLabelText(/^to/i), '2099-04-01');
    await userEvent.click(screen.getByRole('button', { name: /^search$/i }));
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
    renderApp('/events');
    await screen.findByRole('article', { name: 'Rock Night' });

    await userEvent.type(searchBox(), 'x');
    await userEvent.click(screen.getByRole('button', { name: /^search$/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Invalid search');
  });

  it('clears the search and shows all upcoming events again', async () => {
    mockList([rock, summit]);
    mockSearch([rock]);
    renderApp('/events');
    await screen.findByRole('article', { name: 'Dev Summit' });

    await userEvent.type(searchBox(), 'rock');
    await userEvent.click(screen.getByRole('button', { name: /^search$/i }));
    await waitFor(() => expect(screen.queryByRole('article', { name: 'Dev Summit' })).not.toBeInTheDocument());

    await userEvent.click(screen.getByRole('button', { name: /clear/i }));

    expect(await screen.findByRole('article', { name: 'Dev Summit' })).toBeInTheDocument();
    expect(searchBox()).toHaveValue('');
  });
});

describe('front page', () => {
  it('shows the search bar and type boxes but no events until you pick or search', async () => {
    let fetched = false;
    server.use(
      http.get('/api/events', () => {
        fetched = true;
        return HttpResponse.json({ events: [rock] });
      }),
    );
    renderApp('/');

    expect(screen.getByRole('search', { name: /search events/i })).toBeInTheDocument();
    expect(screen.getByRole('navigation', { name: /browse by type/i })).toBeInTheDocument();
    expect(screen.queryByRole('article')).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: /browse all events/i })).toHaveAttribute('href', '/events');
    expect(fetched).toBe(false);
  });

  it('opens the events page with the matches after a search, keeping what was typed', async () => {
    const queries = mockSearch([rock]);
    renderApp('/');

    await userEvent.type(searchBox(), 'rock');
    await openFilters();
    await userEvent.type(screen.getByLabelText(/min price/i), '12.5');
    await userEvent.click(screen.getByRole('button', { name: /^search$/i }));

    expect(await screen.findByRole('heading', { level: 2, name: 'Search results' })).toBeInTheDocument();
    expect(await screen.findByRole('article', { name: 'Rock Night' })).toBeInTheDocument();
    expect(Object.fromEntries(queries[0])).toEqual({ q: 'rock', minPrice: '1250' });
    expect(searchBox()).toHaveValue('rock');
    expect(screen.getByLabelText(/min price/i)).toHaveValue('12.5');
    expect(screen.queryByRole('link', { name: /browse all events/i })).not.toBeInTheDocument();
  });

  it('lists every event under All events at /events, without the Browse all link', async () => {
    mockList([rock]);
    renderApp('/events');

    expect(await screen.findByRole('heading', { level: 2, name: 'All events' })).toBeInTheDocument();
    expect(await screen.findByRole('article', { name: 'Rock Night' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /browse all events/i })).not.toBeInTheDocument();
  });
});

describe('browsing by type', () => {
  it('shows a box for each type that opens its own page with just those events', async () => {
    const queries = mockSearch([soldOut]);
    renderApp('/');

    const types = screen.getByRole('navigation', { name: /browse by type/i });
    for (const [name, slug] of [['Concerts', 'concert'], ['Sports', 'sports'], ['Theatre', 'theatre'], ['Conferences', 'conference']]) {
      expect(within(types).getByRole('link', { name: new RegExp(name) })).toHaveAttribute('href', `/category/${slug}`);
    }

    await userEvent.click(within(types).getByRole('link', { name: /sports/i }));

    expect(await screen.findByRole('heading', { level: 1, name: 'Sports' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: 'Upcoming sports' })).toBeInTheDocument();
    expect(await screen.findByRole('article', { name: 'Cup Final' })).toBeInTheDocument();
    expect(Object.fromEntries(queries[0])).toEqual({ category: 'sports' });
    expect(screen.queryByRole('navigation', { name: /browse by type/i })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: /all types/i })).toHaveAttribute('href', '/');
  });

  it('searches within the type, and Clear shows the whole type again', async () => {
    const queries = mockSearch([summit]);
    renderApp('/category/conference');
    await screen.findByRole('article', { name: 'Dev Summit' });

    await userEvent.type(searchBox(), 'expo');
    await userEvent.click(screen.getByRole('button', { name: /^search$/i }));
    expect(await screen.findByRole('heading', { level: 2, name: 'Search results' })).toBeInTheDocument();
    await waitFor(() => expect(Object.fromEntries(queries[1])).toEqual({ q: 'expo', category: 'conference' }));

    await userEvent.click(screen.getByRole('button', { name: /clear/i }));
    expect(await screen.findByRole('heading', { level: 2, name: 'Upcoming conferences' })).toBeInTheDocument();
  });

  it('says when a type has no upcoming events', async () => {
    mockSearch([]);
    renderApp('/category/theatre');
    expect(await screen.findByText('No upcoming theatre right now.')).toBeInTheDocument();
  });

  it('shows the next four events of a type when its row is hovered', async () => {
    const many = [1, 2, 3, 4, 5].map((n) => makeEvent({ id: `c-${n}`, code: `C-${n}`, name: `Show ${n}` }));
    const queries = mockSearch(many);
    renderApp('/');
    const types = screen.getByRole('navigation', { name: /browse by type/i });

    await userEvent.hover(within(types).getByRole('link', { name: /concerts/i }));

    const preview = await screen.findByRole('list', { name: 'Upcoming concerts' });
    expect(within(preview).getAllByRole('link')).toHaveLength(4);
    expect(within(preview).getByRole('link', { name: /show 1/i })).toHaveAttribute('href', '/events/c-1');
    expect(within(preview).queryByText('Show 5')).not.toBeInTheDocument();
    expect(Object.fromEntries(queries[0])).toEqual({ category: 'concert' });

    await userEvent.hover(within(types).getByRole('link', { name: /concerts/i }));
    expect(queries).toHaveLength(1);
  });

  it('says when a hovered type has no events, or they cannot load', async () => {
    mockSearch([]);
    renderApp('/');
    const types = screen.getByRole('navigation', { name: /browse by type/i });
    await userEvent.hover(within(types).getByRole('link', { name: /theatre/i }));
    expect(await screen.findByText('No upcoming theatre right now.')).toBeInTheDocument();

    server.use(http.get('/api/events/search', () => HttpResponse.json(apiError('INTERNAL_ERROR', 'boom'), { status: 500 })));
    await userEvent.hover(within(types).getByRole('link', { name: /sports/i }));
    expect(await screen.findByText(/couldn't load events/i)).toBeInTheDocument();
  });

  it('sends an unknown type to all events', async () => {
    mockList([rock]);
    renderApp('/category/opera');
    expect(await screen.findByRole('heading', { level: 2, name: 'All events' })).toBeInTheDocument();
  });

  it('never lists events on the front page', async () => {
    renderApp('/?category=conference');
    expect(screen.getByRole('navigation', { name: /browse by type/i })).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByRole('article')).not.toBeInTheDocument());
  });
});

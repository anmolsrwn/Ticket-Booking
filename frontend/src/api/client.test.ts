import { http, HttpResponse } from 'msw';
import { server } from '../test/server';
import { ApiError, apiRequest, errorMessage } from './client';

describe('apiRequest', () => {
  it('sends the token, a JSON body and only non-empty query values', async () => {
    let seen: { url: URL; auth: string | null; type: string | null; body: unknown } | undefined;
    server.use(
      http.post('*/api/things', async ({ request }) => {
        seen = {
          url: new URL(request.url),
          auth: request.headers.get('Authorization'),
          type: request.headers.get('Content-Type'),
          body: await request.json(),
        };
        return HttpResponse.json({ ok: true });
      }),
    );

    const result = await apiRequest('/api/things', {
      method: 'POST',
      token: 'abc',
      body: { a: 1 },
      query: { keep: 'yes', empty: '', missing: undefined },
    });

    expect(result).toEqual({ ok: true });
    expect(seen?.auth).toBe('Bearer abc');
    expect(seen?.type).toBe('application/json');
    expect(seen?.body).toEqual({ a: 1 });
    expect(Object.fromEntries(seen!.url.searchParams)).toEqual({ keep: 'yes' });
  });

  it('sends no Authorization or Content-Type header when there is no token or body', async () => {
    let headers: Headers | undefined;
    server.use(
      http.get('*/api/plain', ({ request }) => {
        headers = request.headers;
        return HttpResponse.json([]);
      }),
    );

    await apiRequest('/api/plain');

    expect(headers?.get('Authorization')).toBeNull();
    expect(headers?.get('Content-Type')).toBeNull();
  });

  it('returns undefined for 204 No Content', async () => {
    server.use(http.delete('*/api/things/1', () => new HttpResponse(null, { status: 204 })));

    await expect(apiRequest('/api/things/1', { method: 'DELETE' })).resolves.toBeUndefined();
  });

  it('turns a contract error body into an ApiError with code, message and details', async () => {
    const details = [{ field: 'tickets', message: 'Too many' }];
    server.use(
      http.post('*/api/fail', () =>
        HttpResponse.json({ error: { code: 'VALIDATION_ERROR', message: 'Bad', details } }, { status: 400 }),
      ),
    );

    await expect(apiRequest('/api/fail', { method: 'POST', body: {} })).rejects.toMatchObject({
      status: 400,
      code: 'VALIDATION_ERROR',
      message: 'Bad',
      details,
    });
  });

  it.each([
    ['a non-JSON error body', () => new HttpResponse('<html>Bad gateway</html>', { status: 502 })],
    ['a JSON body without an error object', () => HttpResponse.json({ oops: true }, { status: 500 })],
  ])('falls back to a generic error for %s', async (_label, respond) => {
    server.use(http.get('*/api/broken', respond));

    const error = await apiRequest('/api/broken').catch((e: unknown) => e);

    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ code: 'INTERNAL_ERROR', message: 'Something went wrong. Please try again.' });
  });

  it('reports a network failure as status 0 NETWORK_ERROR', async () => {
    server.use(http.get('*/api/offline', () => HttpResponse.error()));

    await expect(apiRequest('/api/offline')).rejects.toMatchObject({ status: 0, code: 'NETWORK_ERROR' });
  });
});

describe('errorMessage', () => {
  it('uses the API message for an ApiError', () => {
    expect(errorMessage(new ApiError(409, 'EVENT_CODE_TAKEN', 'Code taken'))).toBe('Code taken');
  });

  it.each([new Error('internal detail'), 'a string', undefined])('hides anything else (%p) behind a generic message', (value) => {
    expect(errorMessage(value)).toBe('Something went wrong. Please try again.');
  });
});

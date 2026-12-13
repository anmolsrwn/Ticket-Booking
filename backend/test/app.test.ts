import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import request from 'supertest';
import { createApp } from '../src/app';

describe('app error handling (contract error format)', () => {
  const app = createApp();

  it('answers unknown routes with 404 ROUTE_NOT_FOUND', async () => {
    const response = await request(app).get('/api/does-not-exist');

    expect(response.status).toBe(404);
    expect(response.body).toEqual({
      error: { code: 'ROUTE_NOT_FOUND', message: expect.any(String) },
    });
  });

  it('answers malformed JSON bodies with 400 VALIDATION_ERROR', async () => {
    const response = await request(app)
      .post('/api/auth/login')
      .set('Content-Type', 'application/json')
      .send('{"email": ');

    expect(response.status).toBe(400);
    expect(response.body.error).toMatchObject({ code: 'VALIDATION_ERROR' });
  });
});

describe('serving the built website', () => {
  let dir: string;
  let app: ReturnType<typeof createApp>;

  beforeAll(() => {
    dir = mkdtempSync(path.join(tmpdir(), 'site-'));
    writeFileSync(path.join(dir, 'index.html'), '<!doctype html><title>Encore</title>');
    writeFileSync(path.join(dir, 'app.js'), 'console.log(1)');
    app = createApp({ staticDir: dir });
  });

  afterAll(() => rmSync(dir, { recursive: true, force: true }));

  it('serves files from the site folder', async () => {
    const response = await request(app).get('/app.js');
    expect(response.status).toBe(200);
    expect(response.text).toBe('console.log(1)');
  });

  it.each(['/', '/events/123', '/category/sports'])('answers the page %s with index.html', async (url) => {
    const response = await request(app).get(url);
    expect(response.status).toBe(200);
    expect(response.text).toContain('<title>Encore</title>');
  });

  it('still answers unknown API routes with a 404 error', async () => {
    const response = await request(app).get('/api/nope');
    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe('ROUTE_NOT_FOUND');
  });
});

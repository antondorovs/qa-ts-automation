import { test, expect } from './fixtures/api.fixture';

for (const { endpoint, field, payload } of [
  { endpoint: '/users', field: 'name', payload: { name: 'MARKER', username: 'escaped', email: 'qa@example.com' } },
  { endpoint: '/posts', field: 'title', payload: { title: 'MARKER', body: 'Post body', userId: 1 } },
  { endpoint: '/comments', field: 'name', payload: { name: 'MARKER', email: 'qa@example.com', body: 'Comment body', postId: 1 } },
]) {
  test(`@api @contract POST ${endpoint} decodes Unicode-escaped JSON member names`, async ({ request, mockApiServer }) => {
    const members = Object.entries(payload).map(([key, value]) => {
      const escapedKey = [...key].map((character) => (
        `\\u${character.charCodeAt(0).toString(16).padStart(4, '0')}`
      )).join('');
      return `"${escapedKey}":${JSON.stringify(value)}`;
    });
    const response = await request.post(`${mockApiServer.baseUrl}${endpoint}`, {
      headers: { 'content-type': 'application/json' },
      data: Buffer.from(`{${members.join(',')}}`),
    });

    expect(response.status()).toBe(201);
    const created = await response.json();
    expect(created).toMatchObject(payload);
    const collection = await request.get(`${mockApiServer.baseUrl}${endpoint}`);
    expect(collection.status()).toBe(200);
    expect(await collection.json()).toContainEqual(created);
  });

  test(`@api @contract POST ${endpoint} preserves literal escape-looking text`, async ({ request, mockApiServer }) => {
    const text = String.raw`literal newline: \n Unicode: \u0416 surrogate: \ud83d\ude00 unsupported: \q malformed: \u00GG`;
    const expected = { ...payload, [field]: text };
    const response = await request.post(`${mockApiServer.baseUrl}${endpoint}`, {
      headers: { 'content-type': 'application/json' },
      data: Buffer.from(JSON.stringify(expected)),
    });

    expect(response.status()).toBe(201);
    const created = await response.json();
    expect(created).toMatchObject(expected);
    const collection = await request.get(`${mockApiServer.baseUrl}${endpoint}`);
    expect(collection.status()).toBe(200);
    expect(await collection.json()).toContainEqual(created);
  });

  test(`@api @contract POST ${endpoint} decodes and persists valid JSON escapes`, async ({ request, mockApiServer }) => {
    const text = 'quote: " slash: \\ newline: \n tab: \t Unicode: Ж 😀';
    const expected = { ...payload, [field]: text };
    const body = JSON.stringify(expected).replace('Ж', '\\u0416').replace('😀', '\\ud83d\\ude00');
    const response = await request.post(`${mockApiServer.baseUrl}${endpoint}`, {
      headers: { 'content-type': 'application/json' },
      data: Buffer.from(body),
    });

    expect(response.status()).toBe(201);
    const created = await response.json();
    expect(created).toMatchObject(expected);
    const collection = await request.get(`${mockApiServer.baseUrl}${endpoint}`);
    expect(collection.status()).toBe(200);
    expect(await collection.json()).toContainEqual(created);
  });
}

const invalidBodies = [
  ...[
    { name: 'truncated object', body: '{' },
    { name: 'trailing comma', body: '{"name":"QA",}' },
    { name: 'JSON comment', body: '{"name":/* comment */"QA"}' },
    { name: 'multiple JSON documents', body: '{} {}' },
    { name: 'unescaped newline', body: '{"name":"line\nbreak"}' },
    { name: 'unsupported escape', body: '{"name":"\\q"}' },
    { name: 'JavaScript hexadecimal escape', body: '{"name":"\\x41"}' },
    { name: 'truncated Unicode escape', body: '{"name":"\\u12"}' },
    { name: 'non-hexadecimal Unicode escape', body: '{"name":"\\u00GG"}' },
  ].map((example) => ({ ...example, error: 'Request body must contain valid JSON' })),
  ...['null', '[]', '"text"', '42', 'true'].map((body) => ({
    name: `non-object JSON (${body})`,
    body,
    error: 'JSON request body must be an object',
  })),
];

for (const endpoint of ['/users', '/posts', '/comments', '/api/login']) {
  test(`@api @contract POST ${endpoint} rejects invalid JSON bodies without changing data`, async ({
    request,
    mockApiServer,
  }) => {
    const collections = ['/users', '/posts', '/comments'];
    const before = await Promise.all(collections.map(async (path) => {
      const response = await request.get(`${mockApiServer.baseUrl}${path}`);
      expect(response.status()).toBe(200);
      return response.json();
    }));

    for (const { name, body, error } of invalidBodies) {
      await test.step(name, async () => {
        const response = await request.post(`${mockApiServer.baseUrl}${endpoint}`, {
          headers: { 'content-type': 'application/json' },
          data: Buffer.from(body),
        });

        expect(response.status()).toBe(400);
        expect(response.headers()['content-type']).toContain('application/json');
        expect(await response.json()).toEqual({ error });
      });
    }

    for (const [index, path] of collections.entries()) {
      const response = await request.get(`${mockApiServer.baseUrl}${path}`);
      expect(response.status()).toBe(200);
      expect(await response.json()).toEqual(before[index]);
    }
  });
}

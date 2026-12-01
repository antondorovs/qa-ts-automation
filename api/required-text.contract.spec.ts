import { test, expect } from './fixtures/api.fixture';

const createCases = [
  {
    endpoint: '/users',
    fields: ['name', 'username', 'email'],
    payload: { name: 'QA User', username: 'qa_user', email: 'qa@example.com' },
  },
  {
    endpoint: '/posts',
    fields: ['title', 'body'],
    payload: { title: 'QA Post', body: 'Post body', userId: 1 },
  },
  {
    endpoint: '/comments',
    fields: ['name', 'email', 'body'],
    payload: { name: 'QA Comment', email: 'qa@example.com', body: 'Comment body', postId: 1 },
  },
];

const blankTextValues = [
  '',
  ' \t\n ',
  '\u00a0\u202f', // Nonbreaking spaces.
  '\u1680\u2000\u2001\u2002\u2003\u2004\u2005\u2006\u2007\u2008\u2009\u200a\u205f\u3000', // Unicode spaces.
  '\u2028\u2029', // Line and paragraph separators.
  '\ufeff', // Byte order mark treated as whitespace by trim().
];

for (const { endpoint, fields, payload } of createCases) {
  test(`@api @contract POST ${endpoint} rejects missing, blank and non-string required text`, async ({ request, mockApiServer }) => {
    const url = `${mockApiServer.baseUrl}${endpoint}`;
    const before = await request.get(url);
    expect(before.status()).toBe(200);
    const records = await before.json();

    for (const field of fields) {
      for (const value of [undefined, null, ...blankTextValues, 17, false, {}, []]) {
        await test.step(`${field}=${JSON.stringify(value) ?? 'omitted'}`, async () => {
          const response = await request.post(url, { data: { ...payload, [field]: value } });
          expect(response.status()).toBe(400);
          expect(response.headers()['content-type']).toContain('application/json');
          const body = await response.json();
          expect(typeof body.error).toBe('string');
          expect(body.error.length).toBeGreaterThan(0);
        });
      }
    }

    const after = await request.get(url);
    expect(after.status()).toBe(200);
    expect(await after.json()).toEqual(records);

    const validResponse = await request.post(url, { data: payload });
    expect(validResponse.status()).toBe(201);
    const created = await validResponse.json();
    expect(created).toEqual({ ...payload, id: records.length + 1 });

    const afterCreation = await request.get(url);
    expect(afterCreation.status()).toBe(200);
    expect(await afterCreation.json()).toEqual([...records, created]);
  });

  test(`@api @contract POST ${endpoint} preserves Unicode padding around required text`, async ({ request, mockApiServer }) => {
    const url = `${mockApiServer.baseUrl}${endpoint}`;
    const before = await request.get(url);
    expect(before.status()).toBe(200);
    const records = await before.json();
    const data = {
      ...payload,
      ...Object.fromEntries(fields.map((field) => [field, `\u00a0\u2003${field}\u2028\ufeff`])),
    };

    const response = await request.post(url, { data });
    expect(response.status()).toBe(201);
    const created = await response.json();
    expect(created).toMatchObject(data);

    const after = await request.get(url);
    expect(after.status()).toBe(200);
    expect(await after.json()).toEqual([...records, created]);
  });

  test(`@api @contract POST ${endpoint} preserves nonblank text and creates one record`, async ({ request, mockApiServer }) => {
    const url = `${mockApiServer.baseUrl}${endpoint}`;
    const before = await request.get(url);
    expect(before.status()).toBe(200);
    const records = await before.json();
    const data = {
      ...payload,
      ...Object.fromEntries(fields.map((field) => [
        field, field === 'email' ? 'qa@example.com' : `  ${field}: Пример 😀\n`,
      ])),
    };

    const response = await request.post(url, { data });
    expect(response.status()).toBe(201);
    const created = await response.json();
    expect(created).toMatchObject(data);
    expect(Number.isSafeInteger(created.id)).toBe(true);
    expect(created.id).toBeGreaterThan(0);

    const after = await request.get(url);
    expect(after.status()).toBe(200);
    expect(await after.json()).toEqual([...records, created]);
  });
}

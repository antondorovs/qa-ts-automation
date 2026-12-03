import { test, expect } from './fixtures/api.fixture';

for (const { endpoint, parameter } of [
  { endpoint: '/posts', parameter: 'userId' },
  { endpoint: '/comments', parameter: 'postId' },
]) {
  const encodedParameter = [...parameter].map((character) => (
    `%${character.charCodeAt(0).toString(16)}`
  )).join('');

  test(`@api @contract GET ${endpoint} rejects invalid ${parameter} filters`, async ({ request, mockApiServer }) => {
    const invalidValues = [
      'invalid', '', '0', '-1', '1.5', '1e0', 'Infinity', '9007199254740992',
      ' 1', '1 ', '+1', // Numeric coercion must not relax decimal syntax.
      '0x1', '0b1', '0o1', // Alternative numeric bases.
      '\uff11', '\u0661', // Fullwidth and Arabic-Indic digits.
    ];

    for (const value of invalidValues) {
      await test.step(`filter ${JSON.stringify(value)}`, async () => {
        const response = await request.get(`${mockApiServer.baseUrl}${endpoint}`, {
          params: { [parameter]: value },
        });

        expect(response.status()).toBe(400);
        expect(response.headers()['content-type']).toContain('application/json');
        expect(await response.json()).toEqual({ error: `${parameter} must be a positive safe integer` });
      });
    }
  });

  test(`@api @contract GET ${endpoint} rejects malformed and double-encoded ${parameter} values`, async ({ request, mockApiServer }) => {
    for (const value of ['%2531', '%252B1', '%31%00', '%C3%28', '%', '%GG']) {
      await test.step(`encoded filter ${value}`, async () => {
        const response = await request.get(`${mockApiServer.baseUrl}${endpoint}?${encodedParameter}=${value}`);

        expect(response.status()).toBe(400);
        expect(response.headers()['content-type']).toContain('application/json');
        expect(await response.json()).toEqual({ error: `${parameter} must be a positive safe integer` });
      });
    }
  });

  test(`@api @contract GET ${endpoint} rejects repeated ${parameter} filters`, async ({ request, mockApiServer }) => {
    for (const second of ['1', '2', 'invalid']) {
      const response = await request.get(
        `${mockApiServer.baseUrl}${endpoint}?${parameter}=1&${parameter}=${second}`,
      );

      expect(response.status()).toBe(400);
      expect(await response.json()).toEqual({ error: `${parameter} must appear at most once` });
    }
  });

  test(`@api @contract GET ${endpoint} rejects encoded duplicate ${parameter} names`, async ({ request, mockApiServer }) => {
    for (const query of [
      `${parameter}=1&${encodedParameter}=2`,
      `${encodedParameter}=1&${parameter}=invalid`,
    ]) {
      await test.step(query, async () => {
        const response = await request.get(`${mockApiServer.baseUrl}${endpoint}?${query}`);

        expect(response.status()).toBe(400);
        expect(response.headers()['content-type']).toContain('application/json');
        expect(await response.json()).toEqual({ error: `${parameter} must appear at most once` });
      });
    }
  });

  test(`@api @contract GET ${endpoint} applies encoded ${parameter} names and values`, async ({ request, mockApiServer }) => {
    const response = await request.get(`${mockApiServer.baseUrl}${endpoint}`);
    expect(response.status()).toBe(200);
    const all: Record<string, unknown>[] = await response.json();
    expect(all.some((item) => item[parameter] === 1)).toBe(true);
    expect(all.some((item) => item[parameter] !== 1)).toBe(true);

    for (const value of ['1', '01', String(Number.MAX_SAFE_INTEGER)]) {
      const encodedValue = [...value].map((digit) => `%${digit.charCodeAt(0).toString(16)}`).join('');
      const filtered = await request.get(`${mockApiServer.baseUrl}${endpoint}?${encodedParameter}=${encodedValue}`);

      expect(filtered.status()).toBe(200);
      expect(await filtered.json()).toEqual(all.filter((item) => item[parameter] === Number(value)));
    }
  });

  test(`@api @contract GET ${endpoint} preserves omitted and valid ${parameter} filters`, async ({ request, mockApiServer }) => {
    const response = await request.get(`${mockApiServer.baseUrl}${endpoint}`);
    expect(response.status()).toBe(200);
    const all: Record<string, unknown>[] = await response.json();
    expect(all.length).toBeGreaterThan(0);
    expect(all.some((item) => item[parameter] === 1)).toBe(true);

    for (const value of ['1', '01', String(Number.MAX_SAFE_INTEGER)]) {
      const filtered = await request.get(`${mockApiServer.baseUrl}${endpoint}`, {
        params: { [parameter]: value },
      });

      expect(filtered.status()).toBe(200);
      expect(await filtered.json()).toEqual(all.filter((item) => item[parameter] === Number(value)));
    }
  });
}

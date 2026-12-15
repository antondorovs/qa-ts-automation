import { test, expect } from './fixtures/api.fixture';
import { MOCK_AUTH_TOKEN, VALID_LOGIN } from './mock/mock-api.data';
import { buildInvalidLoginPayload } from '../utils/test-data-builder';

test.describe('@api @auth authentication contract', () => {
  test('@smoke valid credentials should return an auth token', async ({ authClient }) => {
    const response = await authClient.login(VALID_LOGIN);
    const body = await response.json();

    expect(body).toEqual({ token: MOCK_AUTH_TOKEN });
  });

  test('@smoke invalid credentials should return unauthorized', async ({ authClient }) => {
    const response = await authClient.loginUnauthorized(
      buildInvalidLoginPayload({ email: VALID_LOGIN.email }),
    );
    const body = await response.json();

    expect(body).toEqual({ error: 'Invalid credentials' });
  });

  test('missing password should return a validation response', async ({ authClient }) => {
    const response = await authClient.loginWithInvalidPayload({
      email: VALID_LOGIN.email,
    });
    const body = await response.json();

    expect(response.status()).toBe(400);
    expect(body).toEqual({ error: 'email and password are required' });
  });

  test('unsupported methods cannot authenticate even with valid credentials', async ({ request, mockApiServer }) => {
    const url = `${mockApiServer.baseUrl}/api/login`;

    for (const method of ['GET', 'PUT', 'PATCH', 'DELETE']) {
      await test.step(method, async () => {
        const response = await request.fetch(url, { method, data: VALID_LOGIN });
        expect(response.status()).toBe(404);
        expect(response.headers()['content-type']).toContain('application/json');
        expect(await response.json()).toEqual({ error: 'Resource not found' });
      });
    }

    const response = await request.post(url, { data: VALID_LOGIN });
    expect(response.status()).toBe(200);
    expect(await response.json()).toEqual({ token: MOCK_AUTH_TOKEN });
  });

  test('whitespace-padded credentials should not authenticate', async ({ request, mockApiServer }) => {
    const url = `${mockApiServer.baseUrl}/api/login`;

    for (const field of ['email', 'password'] as const) {
      for (const whitespace of [' ', '\u00a0']) {
        for (const value of [whitespace + VALID_LOGIN[field], VALID_LOGIN[field] + whitespace]) {
          await test.step(`${field}=${JSON.stringify(value)}`, async () => {
            const response = await request.post(url, { data: { ...VALID_LOGIN, [field]: value } });

            expect(response.status()).toBe(401);
            expect(response.headers()['content-type']).toContain('application/json');
            expect(await response.json()).toEqual({ error: 'Invalid credentials' });
          });
        }
      }
    }
  });

  test('missing and non-string credentials should be rejected without breaking login', async ({ request, mockApiServer }) => {
    const url = `${mockApiServer.baseUrl}/api/login`;

    for (const field of ['email', 'password']) {
      for (const value of [undefined, null, 17, false, {}, []]) {
        await test.step(`${field}=${JSON.stringify(value) ?? 'omitted'}`, async () => {
          const response = await request.post(url, { data: { ...VALID_LOGIN, [field]: value } });

          expect(response.status()).toBe(400);
          expect(response.headers()['content-type']).toContain('application/json');
          expect(await response.json()).toEqual({ error: 'email and password are required' });
        });
      }
    }

    const response = await request.post(url, { data: VALID_LOGIN });
    expect(response.status()).toBe(200);
    expect(await response.json()).toEqual({ token: MOCK_AUTH_TOKEN });
  });
});

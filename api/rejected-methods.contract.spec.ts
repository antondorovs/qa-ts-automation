import { test, expect } from './fixtures/api.fixture';

test('@api @contract individual users reject unsupported writes without changing data', async ({ request, mockApiServer }) => {
  const url = `${mockApiServer.baseUrl}/users`;
  const beforeResponse = await request.get(url);
  expect(beforeResponse.status()).toBe(200);
  const before = await beforeResponse.json();
  const user = before.find((record: { id: number }) => record.id === 1);
  expect(user).toBeDefined();

  for (const method of ['POST', 'PUT', 'PATCH', 'DELETE']) {
    await test.step(method, async () => {
      const response = await request.fetch(`${url}/1`, {
        method,
        data: { name: 'Replacement', username: 'replacement', email: 'replacement@example.com' },
      });
      expect(response.status()).toBe(404);
      expect(await response.json()).toEqual({ error: 'Resource not found' });
      const storedResponse = await request.get(`${url}/1`);
      expect(storedResponse.status()).toBe(200);
      expect(await storedResponse.json()).toEqual(user);
      const collectionResponse = await request.get(url);
      expect(collectionResponse.status()).toBe(200);
      expect(await collectionResponse.json()).toEqual(before);
    });
  }
});

for (const { endpoint, payload } of [
  { endpoint: '/users', payload: { name: 'Rejected user', username: 'rejected', email: 'qa@example.com' } },
  { endpoint: '/posts', payload: { title: 'Rejected post', body: 'Post body', userId: 1 } },
  { endpoint: '/comments', payload: { name: 'Rejected comment', email: 'qa@example.com', body: 'Comment body', postId: 1 } },
]) {
  test(`@api @contract ${endpoint} rejects unsupported write methods without changing data`, async ({
    request,
    mockApiServer,
  }) => {
    const url = `${mockApiServer.baseUrl}${endpoint}`;
    const beforeResponse = await request.get(url);
    expect(beforeResponse.status()).toBe(200);
    const before = await beforeResponse.json();

    for (const method of ['PUT', 'PATCH', 'DELETE']) {
      await test.step(method, async () => {
        const response = await request.fetch(url, { method, data: payload });
        expect(response.status()).toBe(404);
        expect(response.headers()['content-type']).toContain('application/json');
        expect(await response.json()).toEqual({ error: 'Resource not found' });

        const afterResponse = await request.get(url);
        expect(afterResponse.status()).toBe(200);
        expect(await afterResponse.json()).toEqual(before);
      });
    }
  });
}

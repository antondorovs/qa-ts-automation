import { test, expect } from './fixtures/api.fixture';

for (const { endpoint, field, payload } of [
  { endpoint: '/users', field: 'name', payload: { name: 'Concurrent user', username: 'concurrent', email: 'qa@example.com' } },
  { endpoint: '/posts', field: 'title', payload: { title: 'Concurrent post', body: 'Post body', userId: 1 } },
  { endpoint: '/comments', field: 'name', payload: { name: 'Concurrent comment', email: 'qa@example.com', body: 'Comment body', postId: 1 } },
]) {
  test(`@api @contract POST ${endpoint} preserves all concurrent creations with unique IDs`, async ({
    request,
    mockApiServer,
  }) => {
    const url = `${mockApiServer.baseUrl}${endpoint}`;
    const beforeResponse = await request.get(url);
    expect(beforeResponse.status()).toBe(200);
    const before = await beforeResponse.json();
    const existingIds = new Set(before.map((record: { id: number }) => record.id));
    const payloads = Array.from({ length: 5 }, (_, index) => ({
      ...payload,
      [field]: `Concurrent record ${index}`,
    }));

    const created = await Promise.all(payloads.map(async (data) => {
      const response = await request.post(url, { data });
      expect(response.status()).toBe(201);
      const record = await response.json();
      expect(record).toMatchObject(data);
      expect(Number.isSafeInteger(record.id)).toBe(true);
      expect(record.id).toBeGreaterThan(0);
      expect(existingIds.has(record.id)).toBe(false);
      return record;
    }));

    expect(new Set(created.map((record) => record.id)).size).toBe(payloads.length);
    const afterResponse = await request.get(url);
    expect(afterResponse.status()).toBe(200);
    const after = await afterResponse.json();
    expect(after).toHaveLength(before.length + payloads.length);
    expect(after).toEqual(expect.arrayContaining([...before, ...created]));
  });
}

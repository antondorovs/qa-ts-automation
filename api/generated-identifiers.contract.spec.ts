import { test, expect } from './fixtures/api.fixture';

for (const { endpoint, payload } of [
  { endpoint: '/users', payload: { name: 'Generated ID user', username: 'generated', email: 'qa@example.com' } },
  { endpoint: '/posts', payload: { title: 'Generated ID post', body: 'Post body', userId: 1 } },
  { endpoint: '/comments', payload: { name: 'Generated ID comment', email: 'qa@example.com', body: 'Comment body', postId: 1 } },
]) {
  test(`@api @contract POST ${endpoint} replaces client-supplied IDs without overwriting records`, async ({
    request,
    mockApiServer,
  }) => {
    const url = `${mockApiServer.baseUrl}${endpoint}`;
    const beforeResponse = await request.get(url);
    expect(beforeResponse.status()).toBe(200);
    const before = await beforeResponse.json();
    const usedIds = new Set(before.map((record: { id: number }) => record.id));
    const created: Record<string, unknown>[] = [];

    for (const id of [1, 0, Number.MAX_SAFE_INTEGER, 'client-chosen']) {
      await test.step(`supplied ID ${JSON.stringify(id)}`, async () => {
        const response = await request.post(url, { data: { ...payload, id } });
        expect(response.status()).toBe(201);
        const record = await response.json();
        expect(record).toMatchObject(payload);
        expect(Number.isSafeInteger(record.id)).toBe(true);
        expect(record.id).toBeGreaterThan(0);
        expect(record.id).not.toBe(id);
        expect(usedIds.has(record.id)).toBe(false);
        usedIds.add(record.id);
        created.push(record);
      });
    }

    const afterResponse = await request.get(url);
    expect(afterResponse.status()).toBe(200);
    const after = await afterResponse.json();
    expect(after).toHaveLength(before.length + created.length);
    expect(after).toEqual(expect.arrayContaining([...before, ...created]));
  });
}

import { test, expect } from '@playwright/test';
import { MockApiServer } from './mock/mock-api.server';
import { buildUserPayload } from '../utils/test-data-builder';

test('@api @contract restarting the mock API restores seeded users', async ({ request }) => {
  const server = new MockApiServer();

  try {
    await server.start();
    const beforeResponse = await request.get(`${server.baseUrl}/users`);
    expect(beforeResponse.status()).toBe(200);
    const before = await beforeResponse.json();
    const createdResponse = await request.post(`${server.baseUrl}/users`, { data: buildUserPayload() });
    expect(createdResponse.status()).toBe(201);
    const created = await createdResponse.json();
    const storedResponse = await request.get(`${server.baseUrl}/users/${created.id}`);
    expect(storedResponse.status()).toBe(200);
    expect(await storedResponse.json()).toEqual(created);

    await server.stop();
    expect(server.baseUrl).toBe('');
    await server.start();

    const afterResponse = await request.get(`${server.baseUrl}/users`);
    expect(afterResponse.status()).toBe(200);
    expect(await afterResponse.json()).toEqual(before);
    const missingResponse = await request.get(`${server.baseUrl}/users/${created.id}`);
    expect(missingResponse.status()).toBe(404);
    expect(await missingResponse.json()).toEqual({ error: 'User not found' });
  } finally {
    await server.stop();
  }
});

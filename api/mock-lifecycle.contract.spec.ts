import { test, expect } from '@playwright/test';
import { MockApiServer } from './mock/mock-api.server';
import { buildCommentPayload, buildPostPayload, buildUserPayload } from '../utils/test-data-builder';

for (const { endpoint, payload } of [
  { endpoint: '/posts', payload: buildPostPayload() },
  { endpoint: '/comments', payload: buildCommentPayload() },
]) {
  test(`@api @contract restart restores ${endpoint} seeds and identifier sequence`, async ({ request }) => {
    const server = new MockApiServer();

    try {
      await server.start();
      const beforeResponse = await request.get(`${server.baseUrl}${endpoint}`);
      expect(beforeResponse.status()).toBe(200);
      const before = await beforeResponse.json();
      const createdResponse = await request.post(`${server.baseUrl}${endpoint}`, { data: payload });
      expect(createdResponse.status()).toBe(201);
      const created = await createdResponse.json();
      const populatedResponse = await request.get(`${server.baseUrl}${endpoint}`);
      expect(populatedResponse.status()).toBe(200);
      expect(await populatedResponse.json()).toEqual([...before, created]);

      await server.stop();
      await server.start();
      const restoredResponse = await request.get(`${server.baseUrl}${endpoint}`);
      expect(restoredResponse.status()).toBe(200);
      expect(await restoredResponse.json()).toEqual(before);

      const recreatedResponse = await request.post(`${server.baseUrl}${endpoint}`, { data: payload });
      expect(recreatedResponse.status()).toBe(201);
      expect(await recreatedResponse.json()).toEqual(created);
    } finally {
      await server.stop();
    }
  });
}

test('@api @contract stopping during startup allows a fresh restart', async ({ request }) => {
  const server = new MockApiServer();

  try {
    const starting = server.start();
    const stopping = server.stop();
    await Promise.all([starting, stopping]);
    expect(server.baseUrl).toBe('');

    await server.start();
    const response = await request.get(`${server.baseUrl}/users`);
    expect(response.status()).toBe(200);
    expect(await response.json()).toHaveLength(10);
  } finally {
    await server.stop();
  }
});

test('@api @contract concurrent mock API starts all wait for readiness', async ({ request }) => {
  const server = new MockApiServer();

  try {
    const addresses = await Promise.all(Array.from({ length: 3 }, async () => {
      await server.start();
      const address = server.baseUrl;
      expect(address).toMatch(/^http:\/\/127\.0\.0\.1:\d+$/);
      const response = await request.get(`${address}/users`);
      expect(response.status()).toBe(200);
      expect(await response.json()).toHaveLength(10);
      return address;
    }));

    expect(new Set(addresses).size).toBe(1);
  } finally {
    await server.stop();
  }
});

test('@api @contract mock API instances isolate user data and shutdown', async ({ request }) => {
  const first = new MockApiServer();
  const second = new MockApiServer();

  try {
    await first.start();
    await second.start();
    expect(first.baseUrl).not.toBe(second.baseUrl);
    const beforeResponse = await request.get(`${second.baseUrl}/users`);
    expect(beforeResponse.status()).toBe(200);
    const before = await beforeResponse.json();
    const createdResponse = await request.post(`${first.baseUrl}/users`, { data: buildUserPayload() });
    expect(createdResponse.status()).toBe(201);
    const created = await createdResponse.json();
    const firstResponse = await request.get(`${first.baseUrl}/users`);
    expect(firstResponse.status()).toBe(200);
    expect(await firstResponse.json()).toEqual([...before, created]);

    const isolatedResponse = await request.get(`${second.baseUrl}/users`);
    expect(isolatedResponse.status()).toBe(200);
    expect(await isolatedResponse.json()).toEqual(before);
    await first.stop();
    const survivingResponse = await request.get(`${second.baseUrl}/users`);
    expect(survivingResponse.status()).toBe(200);
    expect(await survivingResponse.json()).toEqual(before);
  } finally {
    await Promise.all([first.stop(), second.stop()]);
  }
});

test('@api @contract repeated start preserves users and restart restores seeds', async ({ request }) => {
  const server = new MockApiServer();

  try {
    await server.start();
    const beforeResponse = await request.get(`${server.baseUrl}/users`);
    expect(beforeResponse.status()).toBe(200);
    const before = await beforeResponse.json();
    const createdResponse = await request.post(`${server.baseUrl}/users`, { data: buildUserPayload() });
    expect(createdResponse.status()).toBe(201);
    const created = await createdResponse.json();
    const activeUrl = server.baseUrl;
    await server.start();
    expect(server.baseUrl).toBe(activeUrl);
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

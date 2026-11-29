import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import type { AddressInfo } from 'node:net';
import os from 'node:os';
import path from 'node:path';
import test, { after, before } from 'node:test';

const tempDir = path.join(os.tmpdir(), `shopsense-api-test-${Date.now()}`);
const tempStoreFile = path.join(tempDir, 'shopsense-store.json');

process.env.SHOPSENSE_STORE_FILE = tempStoreFile;
process.env.SHOPSENSE_DISABLE_FIRESTORE = 'true';
delete process.env.GEMINI_API_KEY;

const { createApp } = await import('../server/app.js');

let baseUrl = '';
let closeServer: () => Promise<void> = async () => {};

before(async () => {
  await fs.mkdir(tempDir, { recursive: true });
  const app = createApp();
  await new Promise<void>((resolve) => {
    const server = app.listen(0, '127.0.0.1', () => {
      const addr = server.address() as AddressInfo;
      baseUrl = `http://127.0.0.1:${addr.port}`;
      closeServer = () => new Promise<void>((res) => server.close(() => res()));
      resolve();
    });
  });
});

after(async () => {
  await closeServer();
  await fs.rm(tempDir, { recursive: true, force: true });
});

async function apiJson(route: string, init: RequestInit = {}) {
  const res = await fetch(`${baseUrl}${route}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(init.headers ?? {}),
    },
  });
  const body = await res.json();
  return { res, body };
}

function createCookieSession() {
  const jar = new Map<string, string>();
  return async (route: string, init: RequestInit = {}) => {
    const cookieHeader = Array.from(jar.entries())
      .map(([k, v]) => `${k}=${v}`)
      .join('; ');
    const res = await fetch(`${baseUrl}${route}`, {
      ...init,
      headers: {
        'Content-Type': 'application/json',
        ...(cookieHeader ? { Cookie: cookieHeader } : {}),
        ...(init.headers ?? {}),
      },
    });
    const setCookies =
      typeof res.headers.getSetCookie === 'function'
        ? res.headers.getSetCookie()
        : res.headers.get('set-cookie')
          ? [res.headers.get('set-cookie')!]
          : [];
    for (const raw of setCookies) {
      const pair = raw.split(';')[0];
      const eq = pair.indexOf('=');
      if (eq > 0) {
        const name = pair.slice(0, eq).trim();
        const val = pair.slice(eq + 1).trim();
        if (!val || raw.includes('Max-Age=0')) jar.delete(name);
        else jar.set(name, val);
      }
    }
    const body = await res.json();
    return { res, body, setCookie: setCookies.join('; ') || null };
  };
}

test('GET /api/health returns strict security headers and omits x-powered-by', async () => {
  const { res, body } = await apiJson('/api/health');
  assert.equal(res.status, 200);
  assert.equal(body.ok, true);
  assert.equal(body.persistenceMode, 'local');
  assert.equal(res.headers.get('x-powered-by'), null);
  const csp = res.headers.get('content-security-policy') ?? '';
  assert.ok(csp.includes("script-src 'self'"));
  assert.equal(csp.includes("'unsafe-inline'"), false);
  assert.ok(res.headers.get('permissions-policy'));
});

test('fresh workspace isolates signed cookie sessions and supports CRUD + counter sale adjust', async () => {
  const clientA = createCookieSession();
  const clientB = createCookieSession();

  const createRes = await clientA('/api/products?mode=fresh', {
    method: 'POST',
    body: JSON.stringify({
      name: 'Farm Milk 1L',
      quantity: 10,
      unitPrice: 68,
      dateType: 'expiry',
      relevantDate: '2026-12-20',
      category: 'Dairy & Chilled',
      minThreshold: 5,
      maxStock: 20,
    }),
  });
  assert.equal(createRes.res.status, 201);
  assert.ok((createRes.setCookie ?? '').includes('shopsense_sid='));
  const productId = createRes.body.product.id as string;

  // Separate session cannot read Client A's fresh shop ledger
  const wsB = await clientB('/api/workspace?mode=fresh');
  assert.equal(wsB.res.status, 200);
  assert.equal(wsB.body.products.length, 0);

  // Forged cookie cannot hijack Client A's session
  const forged = await apiJson('/api/workspace?mode=fresh', {
    headers: { Cookie: 'shopsense_sid=ss-forged.invalidSignature' },
  });
  assert.equal(forged.body.products.length, 0);

  // 1-click counter sale (-4 units)
  const saleRes = await clientA(`/api/products/${productId}/adjust?mode=fresh`, {
    method: 'PATCH',
    body: JSON.stringify({ delta: -4 }),
  });
  assert.equal(saleRes.res.status, 200);
  assert.equal(saleRes.body.product.quantity, 6);

  // Over-deducting beyond available stock returns 400
  const overdraftRes = await clientA(`/api/products/${productId}/adjust?mode=fresh`, {
    method: 'PATCH',
    body: JSON.stringify({ delta: -99 }),
  });
  assert.equal(overdraftRes.res.status, 400);

  // Invalid product creation fails with 400
  const badRes = await clientA('/api/products?mode=fresh', {
    method: 'POST',
    body: JSON.stringify({ name: 'X', quantity: -1, unitPrice: -10 }),
  });
  assert.equal(badRes.res.status, 400);

  // Delete succeeds
  const delRes = await clientA(`/api/products/${productId}?mode=fresh`, {
    method: 'DELETE',
  });
  assert.equal(delRes.res.status, 200);
});

test('POST /api/products/import partially imports valid rows and skips invalid ones', async () => {
  const client = createCookieSession();
  const res = await client('/api/products/import?mode=fresh', {
    method: 'POST',
    body: JSON.stringify({
      rows: [
        {
          name: 'Basmati Rice 5kg',
          quantity: 12,
          unitPrice: 480,
          dateType: 'restock',
          relevantDate: '2026-11-28',
        },
        {
          name: 'Broken Row',
          quantity: -5,
          unitPrice: 100,
          dateType: 'expiry',
          relevantDate: '2026-12-01',
        },
      ],
    }),
  });
  assert.equal(res.res.status, 201);
  assert.equal(res.body.importedCount, 1);
  assert.equal(res.body.skippedCount, 1);
});

test('POST /api/promo/generate and /api/advisor return verified deterministic output', async () => {
  const demoWs = await apiJson('/api/workspace?mode=demo');
  assert.equal(demoWs.res.status, 200);
  const firstProduct = demoWs.body.products[0];

  const promoRes = await apiJson('/api/promo/generate', {
    method: 'POST',
    body: JSON.stringify({
      mode: 'demo',
      targetType: 'product',
      targetId: firstProduct.id,
      language: 'Marathi',
      tone: 'Friendly',
      channel: 'In-store Signboard',
      approvedDiscount: '15% off',
    }),
  });
  assert.equal(promoRes.res.status, 200);
  assert.ok(promoRes.body.message.includes(firstProduct.name));
  assert.ok(promoRes.body.message.includes('15% off'));

  const advisorRes = await apiJson('/api/advisor', {
    method: 'POST',
    body: JSON.stringify({
      mode: 'demo',
      question: 'Which products need urgent restock?',
    }),
  });
  assert.equal(advisorRes.res.status, 200);
  assert.ok(typeof advisorRes.body.answer === 'string' && advisorRes.body.answer.length > 20);
});

test('malformed JSON returns HTTP 400 cleanly instead of 500', async () => {
  const res = await fetch(`${baseUrl}/api/products?mode=fresh`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: '{"brokenJson":',
  });
  assert.equal(res.status, 400);
  const body = await res.json();
  assert.equal(body.error, 'Invalid JSON request payload.');
});

test('prototype pollution keys and unknown product IDs are cleanly rejected', async () => {
  const protoRes = await fetch(`${baseUrl}/api/products?mode=fresh`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: '{"__proto__":{"polluted":true},"name":"Milk","quantity":5,"unitPrice":50,"dateType":"expiry","relevantDate":"2026-12-20"}',
  });
  assert.equal(protoRes.status, 400);

  const notFoundRes = await apiJson('/api/products/nonexistent-id?mode=fresh', {
    method: 'PUT',
    body: JSON.stringify({
      name: 'Valid Product',
      quantity: 10,
      unitPrice: 50,
      dateType: 'expiry',
      relevantDate: '2026-12-20',
    }),
  });
  assert.equal(notFoundRes.res.status, 404);
});

test('Shop passcode lock enforces 423 Locked -> 401 wrong PIN -> scrypt unlock -> clean writes', async () => {
  const client = createCookieSession();

  const ws = await client('/api/workspace?mode=fresh');
  assert.equal(ws.res.status, 200);
  assert.ok((ws.setCookie ?? '').includes('HttpOnly'));

  const setPin = await client('/api/auth/pin', {
    method: 'POST',
    body: JSON.stringify({ pin: '2580' }),
  });
  assert.equal(setPin.res.status, 200);
  assert.equal(setPin.body.pinProtected, true);

  const lockRes = await client('/api/auth/lock', { method: 'POST' });
  assert.equal(lockRes.res.status, 200);
  assert.equal(lockRes.body.pinUnlocked, false);

  const lockedWs = await client('/api/workspace?mode=fresh');
  assert.equal(lockedWs.res.status, 200);
  assert.equal(lockedWs.body.pinUnlocked, false);
  assert.equal(lockedWs.body.products.length, 0);

  const lockedTriage = await client('/api/triage?mode=fresh&useAi=false');
  assert.equal(lockedTriage.res.status, 423);

  const blockedWrite = await client('/api/products?mode=fresh', {
    method: 'POST',
    body: JSON.stringify({
      name: 'Locked Item',
      quantity: 5,
      unitPrice: 40,
      dateType: 'expiry',
      relevantDate: '2026-12-20',
    }),
  });
  assert.equal(blockedWrite.res.status, 423);

  const badUnlock = await client('/api/auth/unlock', {
    method: 'POST',
    body: JSON.stringify({ pin: '9999' }),
  });
  assert.equal(badUnlock.res.status, 401);

  const okUnlock = await client('/api/auth/unlock', {
    method: 'POST',
    body: JSON.stringify({ pin: '2580' }),
  });
  assert.equal(okUnlock.res.status, 200);
  assert.equal(okUnlock.body.pinUnlocked, true);

  const okWrite = await client('/api/products?mode=fresh', {
    method: 'POST',
    body: JSON.stringify({
      name: 'Unlocked Item',
      quantity: 5,
      unitPrice: 40,
      dateType: 'expiry',
      relevantDate: '2026-12-20',
    }),
  });
  assert.equal(okWrite.res.status, 201);
});

test('settings update and workspace reset/clear endpoints persist cleanly', async () => {
  const client = createCookieSession();
  const putRes = await client('/api/settings?mode=fresh', {
    method: 'PUT',
    body: JSON.stringify({
      shopName: 'Kaveri Mart',
      locality: 'Pune',
      expiryWarningDays: 7,
      excessStockMultiplier: 2,
      defaultMinThreshold: 8,
    }),
  });
  assert.equal(putRes.res.status, 200);
  assert.equal(putRes.body.settings.shopName, 'Kaveri Mart');

  const clearRes = await client('/api/fresh/clear', { method: 'POST' });
  assert.equal(clearRes.res.status, 200);
  assert.equal(clearRes.body.products.length, 0);

  const resetRes = await apiJson('/api/demo/reset', { method: 'POST' });
  assert.equal(resetRes.res.status, 200);
  assert.equal(resetRes.body.products.length, 11);
});

test('demo presets switch cleanly across kirana, bakery, and pharmacy', async () => {
  const bakeryRes = await apiJson('/api/demo/reset', {
    method: 'POST',
    body: JSON.stringify({ preset: 'bakery' }),
  });
  assert.equal(bakeryRes.res.status, 200);
  assert.equal(bakeryRes.body.demoPreset, 'bakery');
  assert.equal(bakeryRes.body.settings.shopName, 'Sunrise Artisanal Bakery');

  const pharmacyRes = await apiJson('/api/demo/reset', {
    method: 'POST',
    body: JSON.stringify({ preset: 'pharmacy' }),
  });
  assert.equal(pharmacyRes.res.status, 200);
  assert.equal(pharmacyRes.body.demoPreset, 'pharmacy');
  assert.equal(pharmacyRes.body.settings.shopName, 'Arogya Community Pharmacy');

  const kiranaRes = await apiJson('/api/demo/reset', {
    method: 'POST',
    body: JSON.stringify({ preset: 'kirana' }),
  });
  assert.equal(kiranaRes.res.status, 200);
  assert.equal(kiranaRes.body.demoPreset, 'kirana');
});

test('rate limiter returns 429 with Retry-After and oversized payloads return 413', async () => {
  const bigBody = JSON.stringify({ name: 'x'.repeat(600 * 1024) });
  const res413 = await fetch(`${baseUrl}/api/products?mode=fresh`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: bigBody,
  });
  assert.equal(res413.status, 413);

  const authIp = '198.51.100.77';
  let hit429 = false;
  for (let i = 0; i < 15; i++) {
    const r = await apiJson('/api/auth/unlock', {
      method: 'POST',
      headers: { 'x-forwarded-for': authIp },
      body: JSON.stringify({ pin: '1234' }),
    });
    if (r.res.status === 429) {
      hit429 = true;
      assert.ok(Number(r.res.headers.get('retry-after')) >= 1);
      break;
    }
  }
  assert.equal(hit429, true);
});

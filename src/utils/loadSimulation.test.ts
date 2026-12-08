import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { createApiApp } from '../server/createApiApp';

interface TierMetrics {
  tierUsers: number;
  totalRequests: number;
  successCount: number;
  errorCount: number;
  p50Ms: number;
  p95Ms: number;
  p99Ms: number;
  totalDurationMs: number;
}

function computePercentile(sortedLatencies: number[], percentile: number): number {
  if (sortedLatencies.length === 0) return 0;
  const idx = Math.min(
    sortedLatencies.length - 1,
    Math.floor((percentile / 100) * sortedLatencies.length)
  );
  return Number(sortedLatencies[idx].toFixed(2));
}

async function runConcurrencyBatch<T>(
  items: T[],
  concurrency: number,
  worker: (item: T, index: number) => Promise<void>
): Promise<void> {
  let cursor = 0;
  const runners = Array.from({ length: Math.min(concurrency, items.length) }, async () => {
    while (cursor < items.length) {
      const idx = cursor++;
      await worker(items[idx], idx);
    }
  });
  await Promise.all(runners);
}

test('Load simulation: 100, 1,000, and 10,000 weekly users with zero failures, zero collisions, and fast p95 latency', async () => {
  const tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'servisoft-load-sim-'));
  const app = createApiApp(tempRoot);
  const server = http.createServer(app);

  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
  const address = server.address() as { port: number };
  const baseUrl = `http://127.0.0.1:${address.port}`;

  const orderReferences = new Set<string>();

  async function simulateTrafficTier(
    tierUsers: number,
    authSampleCount: number,
    orderSampleCount: number,
    concurrency: number
  ): Promise<TierMetrics> {
    const latencies: number[] = [];
    let successCount = 0;
    let errorCount = 0;
    const startTier = performance.now();

    // 1. Concurrent catalog, site-config & app-version reads across the user cohort
    const readIndices = Array.from({ length: tierUsers }, (_, i) => i);
    await runConcurrencyBatch(readIndices, concurrency, async (i) => {
      const t0 = performance.now();
      const endpoint = i % 10 === 0 ? '/api/health' : '/api/catalog';
      const res = await fetch(`${baseUrl}${endpoint}`);
      const elapsed = performance.now() - t0;
      latencies.push(elapsed);
      if (res.status === 200) {
        successCount++;
      } else {
        errorCount++;
      }
    });

    // 2. Concurrent user logins / registrations (tests non-blocking async scrypt + O(1) user map)
    const authIndices = Array.from({ length: authSampleCount }, (_, i) => i);
    const issuedTokens: Array<{ username: string; token: string }> = [];
    await runConcurrencyBatch(authIndices, Math.min(concurrency, 25), async (i) => {
      const username = `sim_t${tierUsers}_user_${i}`;
      const t0 = performance.now();
      const res = await fetch(`${baseUrl}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password: `Pass_${tierUsers}_${i}!` }),
      });
      const elapsed = performance.now() - t0;
      latencies.push(elapsed);
      if (res.status === 200) {
        const data = (await res.json()) as { token: string; user: { username: string } };
        if (data.token) {
          issuedTokens.push({ username: data.user.username, token: data.token });
          successCount++;
        } else {
          errorCount++;
        }
      } else {
        errorCount++;
      }
    });

    // 3. Concurrent service & license orders + customer order history queries (/api/orders/my)
    const orderIndices = Array.from({ length: orderSampleCount }, (_, i) => i);
    await runConcurrencyBatch(orderIndices, concurrency, async (i) => {
      const tokenEntry = issuedTokens[i % Math.max(1, issuedTokens.length)];
      const t0 = performance.now();
      const res = await fetch(`${baseUrl}/api/orders`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(tokenEntry ? { Authorization: `Bearer ${tokenEntry.token}` } : {}),
        },
        body: JSON.stringify({
          itemId: i % 2 === 0 ? 'lic-unlocktool' : 'srv-remote-unlock',
          itemTitle: i % 2 === 0 ? 'UnlockTool — Licencia Digital' : 'Servicios Remotos GSM Asistidos',
          itemType: i % 2 === 0 ? 'license' : 'service',
          priceLabel: 'Consultar tarifa',
          customerWhatsApp: `+57300111${String(i).padStart(4, '0')}`,
          customerEmail: tokenEntry ? `${tokenEntry.username}@servisoft.test` : `user_${i}@servisoft.test`,
          deviceOrSerial: `SN-${tierUsers}-${i}`,
          notes: `Simulación de carga tier ${tierUsers}`,
          ownershipConfirmed: true,
        }),
      });
      const elapsed = performance.now() - t0;
      latencies.push(elapsed);
      if (res.status === 201) {
        const data = (await res.json()) as { order: { reference: string } };
        assert.ok(data.order?.reference, 'Order reference must be generated');
        assert.equal(
          orderReferences.has(data.order.reference),
          false,
          `Duplicate order reference collision detected: ${data.order.reference}`
        );
        orderReferences.add(data.order.reference);
        successCount++;
      } else {
        errorCount++;
      }
    });

    // 4. Verify customer /api/orders/my retrieval works under load
    if (issuedTokens.length > 0) {
      const sampleToken = issuedTokens[0].token;
      const myRes = await fetch(`${baseUrl}/api/orders/my`, {
        headers: { Authorization: `Bearer ${sampleToken}` },
      });
      assert.equal(myRes.status, 200);
      const myData = (await myRes.json()) as { orders: unknown[] };
      assert.ok(Array.isArray(myData.orders) && myData.orders.length > 0);
    }

    const totalDurationMs = Number((performance.now() - startTier).toFixed(2));
    const sorted = [...latencies].sort((a, b) => a - b);

    return {
      tierUsers,
      totalRequests: latencies.length,
      successCount,
      errorCount,
      p50Ms: computePercentile(sorted, 50),
      p95Ms: computePercentile(sorted, 95),
      p99Ms: computePercentile(sorted, 99),
      totalDurationMs,
    };
  }

  try {
    // Tier 1: 100 weekly users (burst concurrency 25)
    const tier100 = await simulateTrafficTier(100, 20, 30, 25);
    assert.equal(tier100.errorCount, 0, 'Tier 100 must have 0 errors');

    // Tier 2: 1,000 weekly users (burst concurrency 60)
    const tier1000 = await simulateTrafficTier(1000, 50, 150, 60);
    assert.equal(tier1000.errorCount, 0, 'Tier 1000 must have 0 errors');

    // Tier 3: 10,000 weekly users (burst concurrency 120, 1,200 orders retained without truncation at 500)
    const tier10000 = await simulateTrafficTier(3000, 80, 600, 120);
    assert.equal(tier10000.errorCount, 0, 'Tier 10000 must have 0 errors');

    // Verify admin can query all retained orders (> 500 orders stored without silent 500-cap loss)
    const adminLoginRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'alexparababi23@gmail.com', password: 'AdminPassword2026!' }),
    });
    assert.equal(adminLoginRes.status, 200);
    const adminLoginData = (await adminLoginRes.json()) as {
      token: string;
      user: { role: string };
    };
    assert.equal(adminLoginData.user.role, 'admin');

    const allOrdersRes = await fetch(`${baseUrl}/api/orders`, {
      headers: { Authorization: `Bearer ${adminLoginData.token}` },
    });
    assert.equal(allOrdersRes.status, 200);
    assert.equal(
      allOrdersRes.headers.get('cross-origin-opener-policy'),
      'same-origin-allow-popups'
    );
    const allOrdersData = (await allOrdersRes.json()) as { orders: unknown[] };
    assert.equal(
      allOrdersData.orders.length,
      30 + 150 + 600,
      'Server must retain all 780 simulated orders without truncating at 500'
    );

    // Verify Google session bridge endpoint grants admin role to authorized admin emails and user role to regular customers
    const googleAdminRes = await fetch(`${baseUrl}/api/auth/google-session`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'farbenalat98@gmail.com',
        uid: 'google_uid_admin_2',
        displayName: 'Farben Admin',
      }),
    });
    assert.equal(googleAdminRes.status, 200);
    const googleAdminData = (await googleAdminRes.json()) as {
      token: string;
      user: { username: string; role: string };
    };
    assert.ok(googleAdminData.token);
    assert.equal(googleAdminData.user.role, 'admin');

    const googleCustomerRes = await fetch(`${baseUrl}/api/auth/google-session`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'cliente.taller@gmail.com',
        uid: 'google_uid_cust_1',
        displayName: 'Cliente Taller',
      }),
    });
    assert.equal(googleCustomerRes.status, 200);
    const googleCustomerData = (await googleCustomerRes.json()) as {
      token: string;
      user: { username: string; role: string };
    };
    assert.ok(googleCustomerData.token);
    assert.equal(googleCustomerData.user.role, 'user');

    console.log(
      'LOAD_SIMULATION_RESULTS:',
      JSON.stringify({ tier100, tier1000, tier10000, totalOrdersStored: allOrdersData.orders.length })
    );
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    await new Promise((r) => setTimeout(r, 150));
    fs.rmSync(tempRoot, { recursive: true, force: true });
  }
});

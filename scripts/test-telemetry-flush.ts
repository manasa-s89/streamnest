// Minimal localStorage polyfill for Node test execution
const store = new Map<string, string>();
(globalThis as any).localStorage = {
  getItem: (key: string) => store.get(key) ?? null,
  setItem: (key: string, val: string) => {
    store.set(key, String(val));
  },
  removeItem: (key: string) => {
    store.delete(key);
  },
  clear: () => store.clear(),
};

import { crmTelemetry, DEFAULT_CRM_ENDPOINT } from '../src/services/crmTelemetry.ts';

function assert(cond: unknown, msg: string) {
  if (!cond) throw new Error(`Assertion failed: ${msg}`);
}

async function runTests() {
  console.log('Running telemetry & flush pending tests...\n');
  const originalFetch = globalThis.fetch;

  try {
    // 1. Corrupted non-array localStorage value returns []
    localStorage.setItem('streamnest_telemetry_events_v1', '{"bad":true}');
    assert(crmTelemetry.getStoredEvents().length === 0, 'corrupted non-array storage should return []');
    console.log('✓ Handles corrupted non-array localStorage safely');

    // 2. Empty flush returns zeros
    crmTelemetry.clearEvents();
    const emptyRes = await crmTelemetry.flushPendingDetailed();
    assert(
      emptyRes.attempted === 0 && emptyRes.flushed === 0 && emptyRes.failed === 0,
      'empty flush should return all zeros'
    );
    console.log('✓ Empty flush returns { attempted: 0, flushed: 0, failed: 0 }');

    // 3. Proxy 502 keeps event pending with dispatchError
    globalThis.fetch = async () =>
      new Response(JSON.stringify({ status: 'error', message: 'Upstream 502 down' }), {
        status: 502,
        headers: { 'content-type': 'application/json' },
      });

    const evt1 = await crmTelemetry.recordEvent('watchlist_changed', 'CUST-84920', {
      content_id: 'sn-mov-1',
      action: 'added',
    });
    await new Promise(r => setTimeout(r, 20));
    let stored = crmTelemetry.getStoredEvents();
    assert(stored.length === 1 && !stored[0].dispatchedToCrm, '502 should keep event pending');
    assert(stored[0].dispatchError === 'Upstream 502 down', '502 should record upstream error message');
    console.log('✓ Proxy 502 marks event pending with error message');

    // 4. Proxy returning 200 HTML SPA fallback does NOT mark dispatched
    globalThis.fetch = async () =>
      new Response('<!doctype html><html></html>', {
        status: 200,
        headers: { 'content-type': 'text/html' },
      });
    const htmlFlush = await crmTelemetry.flushPendingDetailed();
    assert(htmlFlush.attempted === 1 && htmlFlush.flushed === 0 && htmlFlush.failed === 1, 'HTML 200 should fail flush');
    console.log('✓ Non-JSON 200 response does not falsely mark event dispatched');

    // 5. Proxy returning 200 JSON with status:'error' does NOT mark dispatched
    globalThis.fetch = async () =>
      new Response(JSON.stringify({ status: 'error', message: 'Upstream soft error' }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      });
    const softErrFlush = await crmTelemetry.flushPendingDetailed();
    assert(
      softErrFlush.attempted === 1 && softErrFlush.flushed === 0 && softErrFlush.failed === 1,
      'status:error 200 should fail flush'
    );
    console.log('✓ JSON 200 with status:error does not falsely mark event dispatched');

    // 6. Add second event and verify oldest-first flush + success + cleared dispatchError + dedup guard
    const dispatchedIds: string[] = [];
    globalThis.fetch = async (_input: any, init?: any) => {
      const body = JSON.parse(init.body);
      dispatchedIds.push(body.event_id);
      await new Promise(r => setTimeout(r, 25));
      return new Response(JSON.stringify({ status: 'success', event_id: body.event_id }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      });
    };

    // Store second event directly as pending so first attempt doesn't send before flush
    const current = crmTelemetry.getStoredEvents();
    const evt2 = {
      eventId: 'EVT-SECOND',
      eventType: 'user_login' as const,
      customerId: 'CUST-84920',
      timestamp: new Date().toISOString(),
      payload: { login_method: 'demo_credential' },
      dispatchedToCrm: false,
    };
    localStorage.setItem('streamnest_telemetry_events_v1', JSON.stringify([evt2, ...current]));

    // Double-click simulation: two concurrent flushes
    const [flushA, flushB] = await Promise.all([
      crmTelemetry.flushPendingDetailed(),
      crmTelemetry.flushPendingDetailed(),
    ]);
    assert(flushA.attempted === 2 && flushA.flushed === 2 && flushA.failed === 0, 'flushA should flush both events');
    assert(flushB.attempted === 2 && flushB.flushed === 2 && flushB.failed === 0, 'flushB should reuse in-flight promise');
    assert(dispatchedIds.length === 2, `Expected 2 POSTs total (deduped), got ${dispatchedIds.length}`);
    assert(
      dispatchedIds[0] === evt1.eventId && dispatchedIds[1] === evt2.eventId,
      `Expected oldest-first order, got ${dispatchedIds.join(', ')}`
    );
    stored = crmTelemetry.getStoredEvents();
    assert(stored.every(e => e.dispatchedToCrm && !e.dispatchError), 'All events should be dispatched with error cleared');
    console.log('✓ Flush retries oldest-first, clears dispatchError, and deduplicates concurrent calls');

    // 7. Custom endpoint sends directly to custom URL instead of server proxy
    let lastUrl = '';
    globalThis.fetch = async (input: any) => {
      lastUrl = String(input);
      return new Response(JSON.stringify({ status: 'success' }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      });
    };
    crmTelemetry.setCrmEndpoint('https://custom-crm.example.com/');
    await crmTelemetry.recordEvent('watchlist_changed', 'CUST-84920', { action: 'removed' });
    await new Promise(r => setTimeout(r, 20));
    assert(
      lastUrl === 'https://custom-crm.example.com/api/telemetry/events',
      `Custom endpoint should be called directly, got ${lastUrl}`
    );
    crmTelemetry.setCrmEndpoint(DEFAULT_CRM_ENDPOINT);
    console.log('✓ Custom CRM endpoint posts directly without forwarding URL to server proxy');

    // 8. Empty custom endpoint resets cleanly to DEFAULT_CRM_ENDPOINT
    crmTelemetry.setCrmEndpoint('   ');
    assert(
      crmTelemetry.getCrmEndpoint() === DEFAULT_CRM_ENDPOINT,
      'Empty endpoint should reset to DEFAULT_CRM_ENDPOINT'
    );
    console.log('✓ Blank endpoint resets cleanly to default');

    console.log('\n✅ All telemetry & flush pending tests passed!');
  } finally {
    globalThis.fetch = originalFetch;
    localStorage.clear();
  }
}

runTests().catch(err => {
  console.error('\n❌ Test failed:', err);
  process.exit(1);
});


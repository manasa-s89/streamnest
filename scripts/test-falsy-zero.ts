import { parseNumberWithDefault, scoreSubscriberLive, SubscriberMetrics } from '../server/crm.ts';

async function runTests() {
  console.log('Running Task 4 falsy-zero verification tests...\n');

  // 1. parseNumberWithDefault unit tests
  console.log('Checking parseNumberWithDefault behavior:');
  const testCases: Array<[unknown, number, number, string]> = [
    [0, 2, 0, 'literal number 0 must stay 0'],
    ['0', 2, 0, 'string "0" must parse to 0'],
    [0.0, 18.5, 0, 'floating 0.0 must stay 0'],
    [undefined, 2, 2, 'undefined must use fallback'],
    [null, 2, 2, 'null must use fallback'],
    [NaN, 2, 2, 'NaN must use fallback'],
    ['', 2, 2, 'empty string must use fallback'],
    ['invalid', 5, 5, 'non-numeric string must use fallback'],
    [42, 10, 42, 'valid number 42 must stay 42'],
  ];

  for (const [input, fallback, expected, desc] of testCases) {
    const actual = parseNumberWithDefault(input, fallback);
    if (actual !== expected) {
      throw new Error(`Assertion failed for ${desc}: expected ${expected}, got ${actual}`);
    }
    console.log(`  ✓ ${desc} -> ${actual}`);
  }

  // 2. Mock fetch to verify exact payload constructed by scoreSubscriberLive
  console.log('\nChecking scoreSubscriberLive payload generation with downloads_count: 0 and other zero values:');
  const originalFetch = globalThis.fetch;
  let interceptedPayload: any = null;

  globalThis.fetch = async (_input: any, init?: any) => {
    if (init && init.body) {
      interceptedPayload = JSON.parse(init.body);
    }
    return new Response(JSON.stringify({
      customer_id: interceptedPayload.customer_id,
      churn_probability: 0.12,
      churn_probability_pct: '12%',
      risk_tier: 'Low',
      predicted_churn: false,
    }), { status: 200, headers: { 'Content-Type': 'application/json' } });
  };

  try {
    const subscriberWithZeros: SubscriberMetrics = {
      customer_id: 'CUST-ZERO-TEST',
      tenure: 0,
      plan: 'Basic',
      monthly_price: 0,
      watch_hours_last_30_days: 0,
      inactivity_days: 0,
      support_tickets: 0,
      payment_declines: 0,
      downloads_count: 0,
      number_of_devices: 0,
      number_of_profiles: 0,
    };

    const result = await scoreSubscriberLive(subscriberWithZeros, 'http://localhost-test');

    if (!interceptedPayload) {
      throw new Error('Intercepted payload was empty!');
    }

    console.log('Intercepted outgoing ML payload:', interceptedPayload);

    if (interceptedPayload.downloads_count !== 0) {
      throw new Error(`FAIL: downloads_count should be 0, but was ${interceptedPayload.downloads_count}`);
    }
    if (interceptedPayload.watch_hours_last_30_days !== 0) {
      throw new Error(`FAIL: watch_hours_last_30_days should be 0, but was ${interceptedPayload.watch_hours_last_30_days}`);
    }
    if (interceptedPayload.monthly_price !== 0) {
      throw new Error(`FAIL: monthly_price should be 0, but was ${interceptedPayload.monthly_price}`);
    }
    if (interceptedPayload.number_of_devices !== 0) {
      throw new Error(`FAIL: number_of_devices should be 0, but was ${interceptedPayload.number_of_devices}`);
    }
    if (interceptedPayload.number_of_profiles !== 0) {
      throw new Error(`FAIL: number_of_profiles should be 0, but was ${interceptedPayload.number_of_profiles}`);
    }
    if (interceptedPayload.days_since_last_watch !== 0) {
      throw new Error(`FAIL: days_since_last_watch should be 0, but was ${interceptedPayload.days_since_last_watch}`);
    }
    if (interceptedPayload.customer_support_tickets !== 0) {
      throw new Error(`FAIL: customer_support_tickets should be 0, but was ${interceptedPayload.customer_support_tickets}`);
    }
    if (interceptedPayload.payment_failures !== 0) {
      throw new Error(`FAIL: payment_failures should be 0, but was ${interceptedPayload.payment_failures}`);
    }

    if (result.source !== 'live') {
      throw new Error(`FAIL: result.source should be 'live', got ${result.source}`);
    }

    console.log('\n✅ SUCCESS: All falsy-zero tests passed! downloads_count: 0 stays 0 in payload.');
  } finally {
    globalThis.fetch = originalFetch;
  }
}

runTests().catch(err => {
  console.error('\n❌ Test failed:', err);
  process.exit(1);
});


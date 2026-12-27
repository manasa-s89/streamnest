import {
  requireAdminToken,
  validatePredictBody,
  validateTelemetryBody,
  parseNumberWithDefault,
} from '../server/crm.ts';

function createMockReqRes(options: {
  headers?: Record<string, string>;
  body?: any;
}) {
  const req: any = {
    headers: options.headers || {},
    body: options.body,
  };

  let statusCode = 200;
  let responseData: any = null;

  const res: any = {
    status(code: number) {
      statusCode = code;
      return res;
    },
    json(data: any) {
      responseData = data;
      return res;
    },
    send(data: any) {
      responseData = data;
      return res;
    },
    setHeader() {
      return res;
    },
  };

  return { req, res, getStatus: () => statusCode, getData: () => responseData };
}

async function runSecurityUnitTests() {
  console.log('Running API security unit tests (in-memory)...');
  process.env.ADMIN_TOKEN = 'secret-token-123';

  // 1. requireAdminToken without header -> 401
  {
    const { req, res, getStatus, getData } = createMockReqRes({ headers: {} });
    let nextCalled = false;
    requireAdminToken(req, res, () => { nextCalled = true; });
    if (nextCalled || getStatus() !== 401) {
      throw new Error(`Failed: expected 401, got status=${getStatus()}, nextCalled=${nextCalled}`);
    }
    console.log('✓ requireAdminToken rejects missing Authorization header with 401');
  }

  // 2. requireAdminToken with wrong token -> 401
  {
    const { req, res, getStatus } = createMockReqRes({ headers: { authorization: 'Bearer wrong-token' } });
    let nextCalled = false;
    requireAdminToken(req, res, () => { nextCalled = true; });
    if (nextCalled || getStatus() !== 401) {
      throw new Error(`Failed: expected 401 with wrong token`);
    }
    console.log('✓ requireAdminToken rejects mismatched Bearer token with 401');
  }

  // 3. requireAdminToken with matching token -> next() called
  {
    const { req, res, getStatus } = createMockReqRes({ headers: { authorization: 'Bearer secret-token-123' } });
    let nextCalled = false;
    requireAdminToken(req, res, () => { nextCalled = true; });
    if (!nextCalled || getStatus() !== 200) {
      throw new Error(`Failed: expected next() with valid token`);
    }
    console.log('✓ requireAdminToken passes valid Bearer token to next()');
  }

  // 4. validatePredictBody with non-object -> 400
  {
    const { req, res, getStatus } = createMockReqRes({ body: 'invalid-string' });
    let nextCalled = false;
    validatePredictBody(req, res, () => { nextCalled = true; });
    if (nextCalled || getStatus() !== 400) {
      throw new Error('Failed: validatePredictBody should reject non-object body');
    }
    console.log('✓ validatePredictBody rejects non-object body with 400');
  }

  // 5. validatePredictBody with invalid customer_id -> 400
  {
    const { req, res, getStatus } = createMockReqRes({ body: { customer_id: 'a'.repeat(100) } });
    let nextCalled = false;
    validatePredictBody(req, res, () => { nextCalled = true; });
    if (nextCalled || getStatus() !== 400) {
      throw new Error('Failed: validatePredictBody should reject overlong customer_id');
    }
    console.log('✓ validatePredictBody rejects overlong customer_id with 400');
  }

  // 6. validatePredictBody with valid object -> next()
  {
    const { req, res } = createMockReqRes({ body: { customer_id: 'CUST-84920' } });
    let nextCalled = false;
    validatePredictBody(req, res, () => { nextCalled = true; });
    if (!nextCalled) throw new Error('Failed: validatePredictBody should call next()');
    console.log('✓ validatePredictBody accepts valid body');
  }

  // 7. validateTelemetryBody with missing event_type -> 400
  {
    const { req, res, getStatus } = createMockReqRes({ body: { customer_id: 'CUST-123' } });
    let nextCalled = false;
    validateTelemetryBody(req, res, () => { nextCalled = true; });
    if (nextCalled || getStatus() !== 400) {
      throw new Error('Failed: validateTelemetryBody should reject missing event_type');
    }
    console.log('✓ validateTelemetryBody rejects missing event_type with 400');
  }

  // 8. validateTelemetryBody with valid body -> next()
  {
    const { req, res } = createMockReqRes({ body: { event_type: 'user_login', customer_id: 'CUST-123' } });
    let nextCalled = false;
    validateTelemetryBody(req, res, () => { nextCalled = true; });
    if (!nextCalled) throw new Error('Failed: validateTelemetryBody should call next()');
    console.log('✓ validateTelemetryBody accepts valid event_type');
  }

  console.log('\n✅ All API security and validation unit tests passed!');
}

runSecurityUnitTests().catch(err => {
  console.error('\n❌ Security tests failed:', err);
  process.exit(1);
});

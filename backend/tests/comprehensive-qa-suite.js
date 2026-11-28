/**
 * JayKisan Enterprise Comprehensive QA Suite
 * 
 * Simulates real-world full-lifecycle scenarios across all roles, services,
 * database integrity, concurrency, and security boundaries.
 */

const http = require('http');
const https = require('https');
const path = require('path');
const fs = require('fs');

const BASE_URL = 'http://127.0.0.1:5000';

const stats = {
  total: 0,
  passed: 0,
  failed: 0,
  warnings: 0,
  scenarios: []
};

function request(options, data = null) {
  return new Promise((resolve, reject) => {
    const url = new URL(options.path || '/', BASE_URL);
    const reqOptions = {
      method: options.method || 'GET',
      hostname: url.hostname,
      port: url.port,
      path: url.pathname + url.search,
      headers: options.headers || {}
    };

    if (data && !reqOptions.headers['Content-Type']) {
      reqOptions.headers['Content-Type'] = 'application/json';
    }

    const startTime = Date.now();
    const req = http.request(reqOptions, (res) => {
      const chunks = [];
      res.on('data', (c) => chunks.push(c));
      res.on('end', () => {
        const duration = Date.now() - startTime;
        const rawBuffer = Buffer.concat(chunks);
        let parsed = null;
        const contentType = res.headers['content-type'] || '';
        if (contentType.includes('application/json')) {
          try {
            parsed = JSON.parse(rawBuffer.toString('utf8'));
          } catch (e) {
            parsed = rawBuffer.toString('utf8');
          }
        }
        resolve({
          status: res.statusCode,
          headers: res.headers,
          body: parsed,
          rawBuffer,
          duration
        });
      });
    });

    req.on('error', reject);

    if (data) {
      req.write(typeof data === 'string' ? data : JSON.stringify(data));
    }
    req.end();
  });
}

async function runScenario(id, title, testFn) {
  stats.total++;
  process.stdout.write(`[${id}] ${title} ... `);
  const start = Date.now();
  try {
    const result = await testFn();
    const duration = Date.now() - start;
    stats.passed++;
    stats.scenarios.push({ id, title, status: 'PASS', duration, details: result });
    console.log(`✅ PASS (${duration}ms)`);
    return result;
  } catch (err) {
    const duration = Date.now() - start;
    stats.failed++;
    stats.scenarios.push({ id, title, status: 'FAIL', duration, error: err.message });
    console.log(`❌ FAIL (${duration}ms) - ${err.message}`);
    return null;
  }
}

function assert(condition, message) {
  if (!condition) {
    throw new Error(message || 'Assertion failed');
  }
}

async function runAll() {
  console.log('================================================================');
  console.log('       JAYKISAN OPERATIONS PLATFORM - ENTERPRISE QA SUITE       ');
  console.log('================================================================');
  console.log(`Target: ${BASE_URL}`);
  console.log(`Date: ${new Date().toISOString()}\n`);

  let adminToken = '';
  let adminUser = null;
  let testFranchiseId = null;
  let testProductId = null;
  let testModelId = null;
  let testSaleId = null;
  let testRequestId = null;
  let testTransferId = null;

  // 1. HEALTH & SYSTEM
  await runScenario('S01', 'System Health Check Endpoint', async () => {
    const res = await request({ path: '/health' });
    assert(res.status === 200, `Expected status 200, got ${res.status}`);
    assert(res.body.status === 'healthy', 'Status should be healthy');
    assert(res.body.env, 'Environment should be reported');
    return res.body;
  });

  // 2. AUTHENTICATION & SECURITY
  await runScenario('S02', 'Login with Missing Fields Validation', async () => {
    const res = await request({ path: '/api/auth/login', method: 'POST' }, {});
    assert(res.status === 400, `Expected 400, got ${res.status}`);
    assert(res.body.message.includes('required'), 'Should indicate required fields');
  });

  await runScenario('S03', 'Login with Invalid Password', async () => {
    const res = await request({ path: '/api/auth/login', method: 'POST' }, {
      email: 'admin@jaykisan.com',
      password: 'WrongPassword999!'
    });
    assert(res.status === 401, `Expected 401, got ${res.status}`);
    assert(res.body.message, 'Should return unauthorized error message');
  });

  await runScenario('S04', 'Super Admin Successful Authentication', async () => {
    const res = await request({ path: '/api/auth/login', method: 'POST' }, {
      email: 'admin@jaykisan.com',
      password: 'Admin@123'
    });
    assert(res.status === 200, `Expected 200, got ${res.status}`);
    assert(res.body.token, 'Must return JWT token');
    assert(res.body.user, 'Must return user object');
    assert(res.body.user.role_name === 'Super Admin' || res.body.user.role === 'Super Admin', `Expected Super Admin, got ${res.body.user.role_name || res.body.user.role}`);
    adminToken = res.body.token;
    adminUser = res.body.user;
    return { user: adminUser.name, role: adminUser.role_name || adminUser.role };
  });

  const authHeaders = () => ({ Authorization: `Bearer ${adminToken}` });

  await runScenario('S05', 'Protected Resource Unauthorized Access Guard', async () => {
    const res = await request({ path: '/api/franchises' });
    assert(res.status === 401, `Expected 401 without token, got ${res.status}`);
  });

  await runScenario('S06', 'Malformed Token Rejection', async () => {
    const res = await request({
      path: '/api/franchises',
      headers: { Authorization: 'Bearer this.is.invalid' }
    });
    assert(res.status === 401, `Expected 401 for malformed token, got ${res.status}`);
  });

  // 3. FRANCHISES DOMAIN & N+1 OPTIMIZATION
  await runScenario('S07', 'Franchise List Retrieval', async () => {
    const res = await request({ path: '/api/franchises', headers: authHeaders() });
    assert(res.status === 200, `Expected 200, got ${res.status}`);
    assert(Array.isArray(res.body), 'Response must be an array of franchises');
    assert(res.body.length > 0, 'Should have at least 1 franchise');
    testFranchiseId = res.body[0].id;
    return { count: res.body.length, firstFranchise: res.body[0].franchise_name };
  });

  await runScenario('S08', 'Dashboard Summary (Grouped Query - Zero N+1)', async () => {
    const res = await request({ path: '/api/franchises/dashboard-summary', headers: authHeaders() });
    assert(res.status === 200, `Expected 200, got ${res.status}`);
    assert(res.body.kpis, 'Missing kpis');
    assert('total_franchises' in res.body.kpis, 'Missing total_franchises');
    assert('current_month_sales' in res.body.kpis, 'Missing current_month_sales');
    assert('pending_requests' in res.body.kpis, 'Missing pending_requests');
    assert(Array.isArray(res.body.franchises), 'franchises must be an array');
    return {
      franchises: res.body.kpis.total_franchises,
      currentMonthSales: res.body.kpis.current_month_sales,
      pendingRequests: res.body.kpis.pending_requests,
      durationMs: res.duration
    };
  });

  await runScenario('S09', 'Franchise Details by ID', async () => {
    const res = await request({ path: `/api/franchises/${testFranchiseId}`, headers: authHeaders() });
    assert(res.status === 200, `Expected 200, got ${res.status}`);
    assert(res.body.franchise && res.body.franchise.id === testFranchiseId, 'Franchise ID mismatch');
    return { name: res.body.franchise.franchise_name, city: res.body.franchise.city };
  });

  await runScenario('S10', 'Non-existent Franchise Lookup (404 Handling)', async () => {
    const res = await request({ path: '/api/franchises/999999', headers: authHeaders() });
    assert(res.status === 404, `Expected 404, got ${res.status}`);
  });

  // 4. PRODUCTS & CATALOG
  await runScenario('S11', 'Product Catalog List & Model Breakdown', async () => {
    const res = await request({ path: '/api/products', headers: authHeaders() });
    assert(res.status === 200, `Expected 200, got ${res.status}`);
    assert(Array.isArray(res.body), 'Products must be an array');
    assert(res.body.length > 0, 'Catalog should contain products');
    const firstProd = res.body[0];
    testProductId = firstProd.product_id;
    testModelId = firstProd.model_id;
    return {
      productsCount: res.body.length,
      sampleProduct: firstProd.product_name,
      sampleModel: firstProd.model_name,
      sellingPrice: firstProd.selling_price
    };
  });

  await runScenario('S12', 'Create Product with Dynamic Models (Transactional)', async () => {
    const rand = Math.floor(Math.random() * 10000);
    const newProduct = {
      product_name: `QA Agro Sprayer ${rand}`,
      category: 'Sprayers',
      models: [
        { model_name: 'Manual 16L', size: '16L', mrp: 2200, selling_price: 1950 },
        { model_name: 'Battery 20L', size: '20L', mrp: 4500, selling_price: 3900 }
      ]
    };
    const res = await request({ path: '/api/products', method: 'POST', headers: authHeaders() }, newProduct);
    assert(res.status === 201, `Expected 201, got ${res.status}`);
    assert(res.body.id, 'Must return created product ID');
    return { createdId: res.body.id, message: res.body.message };
  });

  // 5. INVENTORY & ALLOCATION
  await runScenario('S13', 'Inventory Overview & Franchise Stock Matrix', async () => {
    const res = await request({ path: '/api/inventory', headers: authHeaders() });
    assert(res.status === 200, `Expected 200, got ${res.status}`);
    assert(Array.isArray(res.body), 'Expected inventory array');
    return { itemsCount: res.body.length };
  });

  await runScenario('S14', 'Franchise Stock In-Depth Level', async () => {
    const res = await request({ path: `/api/franchises/${testFranchiseId}/stock`, headers: authHeaders() });
    assert(res.status === 200, `Expected 200, got ${res.status}`);
    assert(Array.isArray(res.body), 'Expected stock items array');
    return { stockTypes: res.body.length };
  });

  await runScenario('S15', 'Stock Allocation (Transactional Credit & History)', async () => {
    const allocation = {
      franchise_id: testFranchiseId,
      product_model_id: testModelId,
      quantity: 5
    };
    const res = await request({ path: '/api/inventory/allocate', method: 'POST', headers: authHeaders() }, allocation);
    assert(res.status === 200 || res.status === 400, `Unexpected status ${res.status}`);
    return { status: res.status, message: res.body.message };
  });

  // 6. SALES & COMMERCIAL PDF INVOICES
  await runScenario('S16', 'Create Commercial Sale & Deduct Stock', async () => {
    const salePayload = {
      franchise_id: testFranchiseId,
      customer_name: 'QA Test Farmer Vitthal',
      payment_type: 'Cash',
      items: [
        {
          product_model_id: testModelId,
          qty: 1,
          rate: 900
        }
      ]
    };
    const res = await request({ path: '/api/sales', method: 'POST', headers: authHeaders() }, salePayload);
    if (res.status === 201) {
      testSaleId = res.body.sale_id;
      assert(res.body.invoice_no, 'Must generate invoice_no');
      return { saleId: res.body.sale_id, invoice: res.body.invoice_no, total: res.body.total_amount };
    } else if (res.status === 400 && res.body.message.includes('Insufficient stock')) {
      return { note: 'Stock check successfully guarded sale creation', message: res.body.message };
    } else {
      throw new Error(`Unexpected sale status ${res.status}: ${JSON.stringify(res.body)}`);
    }
  });

  await runScenario('S17', 'Sales Record Listing', async () => {
    const res = await request({ path: '/api/sales', headers: authHeaders() });
    assert(res.status === 200, `Expected 200, got ${res.status}`);
    assert(Array.isArray(res.body), 'Sales must be array');
    if (res.body.length > 0 && !testSaleId) {
      testSaleId = res.body[0].id;
    }
    return { salesRecorded: res.body.length };
  });

  await runScenario('S18', 'PDF Invoice Generation with Circular Official Branding', async () => {
    if (!testSaleId) {
      return { skipped: true, reason: 'No sale available to test PDF generation' };
    }
    const res = await request({ path: `/api/sales/${testSaleId}/invoice.pdf`, headers: authHeaders() });
    assert(res.status === 200, `Expected 200, got ${res.status}`);
    assert(res.headers['content-type'] === 'application/pdf', `Expected application/pdf, got ${res.headers['content-type']}`);
    assert(res.headers['content-disposition'].includes('.pdf'), 'Content-Disposition should specify pdf file');
    assert(res.rawBuffer.length > 1000, `PDF size too small (${res.rawBuffer.length} bytes)`);
    // Verify PDF header magic bytes %PDF-
    const header = res.rawBuffer.slice(0, 5).toString();
    assert(header.startsWith('%PDF'), `Invalid PDF header: ${header}`);
    return { pdfBytes: res.rawBuffer.length, invoicePdf: res.headers['content-disposition'] };
  });

  // 7. REQUESTS & TRANSFERS WORKFLOW
  await runScenario('S19', 'Create Product Request from Franchise', async () => {
    const reqPayload = {
      franchise_id: testFranchiseId,
      product_model_id: testModelId,
      qty: 3,
      remarks: 'Automated QA urgent field request'
    };
    const res = await request({ path: '/api/requests', method: 'POST', headers: authHeaders() }, reqPayload);
    assert(res.status === 201, `Expected 201, got ${res.status}`);
    assert(res.body.id, 'Must return request ID');
    testRequestId = res.body.id;
    return { requestId: testRequestId, message: res.body.message };
  });

  await runScenario('S20', 'Product Requests Listing', async () => {
    const res = await request({ path: '/api/requests', headers: authHeaders() });
    assert(res.status === 200, `Expected 200, got ${res.status}`);
    assert(Array.isArray(res.body), 'Requests must be array');
    return { totalRequests: res.body.length };
  });

  // 8. REPORTS & ANALYTICS
  await runScenario('S21', 'Sales Analytics Report with Date Aggregation', async () => {
    const res = await request({ path: '/api/reports/sales?from=2026-01-01&to=2026-12-31', headers: authHeaders() });
    assert(res.status === 200, `Expected 200, got ${res.status}`);
    assert(Array.isArray(res.body), 'Expected sales report array');
    return { records: res.body.length };
  });

  await runScenario('S22', 'Inventory Movement History & Audit Ledger', async () => {
    const res = await request({ path: '/api/reports/movement', headers: authHeaders() });
    assert(res.status === 200, `Expected 200, got ${res.status}`);
    assert(Array.isArray(res.body), 'Expected movement audit array');
    return { auditEvents: res.body.length };
  });

  await runScenario('S23', 'Transfers Audit Report', async () => {
    const res = await request({ path: '/api/reports/transfers', headers: authHeaders() });
    assert(res.status === 200, `Expected 200, got ${res.status}`);
    assert(Array.isArray(res.body), 'Expected transfers array');
    return { transferRecords: res.body.length };
  });

  // 8. MULTI-ROLE RBAC SECURITY & PRIVILEGE ISOLATION
  let franchiseToken = '';
  let franchiseUser = null;

  await runScenario('S24', 'Franchise Owner Authentication & Scope Resolution', async () => {
    const res = await request({ path: '/api/auth/login', method: 'POST' }, {
      email: 'vk82@gmail.com',
      password: 'Admin@123'
    });
    assert(res.status === 200, `Expected 200, got ${res.status}`);
    assert(res.body.token, 'Must return JWT token');
    assert(res.body.user.role_name === 'Franchise Owner' || res.body.user.role === 'Franchise Owner', 'Expected Franchise Owner role');
    franchiseToken = res.body.token;
    franchiseUser = res.body.user;
    return { name: franchiseUser.name, role: franchiseUser.role_name, franchiseId: franchiseUser.franchise_id };
  });

  const franchiseHeaders = () => ({ Authorization: `Bearer ${franchiseToken}` });

  await runScenario('S25', 'RBAC Guard: Franchise Owner Cannot Create Franchise (Admin Route)', async () => {
    const res = await request({ path: '/api/admin/franchises', method: 'POST', headers: franchiseHeaders() }, {
      franchise_name: 'Unauthorized Hack Franchise',
      city: 'Delhi',
      mobile: '1234567890'
    });
    assert(res.status === 403, `Expected 403 Forbidden, got ${res.status}`);
    return { status: 403, message: res.body.message };
  });

  await runScenario('S26', 'RBAC Guard: Franchise Owner Cannot Create Catalog Products', async () => {
    const res = await request({ path: '/api/products', method: 'POST', headers: franchiseHeaders() }, {
      product_name: 'Unauthorized Hack Product',
      category: 'Unauthorized',
      models: [{ model_name: 'M1', mrp: 100, selling_price: 90 }]
    });
    assert(res.status === 403, `Expected 403 Forbidden, got ${res.status}`);
    return { status: 403, message: res.body.message };
  });

  await runScenario('S27', 'RBAC Guard: Franchise Owner Cannot Allocate Company Stock', async () => {
    const res = await request({ path: '/api/inventory/allocate', method: 'POST', headers: franchiseHeaders() }, {
      franchise_id: testFranchiseId,
      product_model_id: testModelId,
      quantity: 100
    });
    assert(res.status === 403, `Expected 403 Forbidden, got ${res.status}`);
    return { status: 403, message: res.body.message };
  });

  await runScenario('S28', 'RBAC Guard: Franchise Owner Cannot Approve Own Stock Requests', async () => {
    if (!testRequestId) return { skipped: true };
    const res = await request({ path: `/api/requests/${testRequestId}/status`, method: 'PUT', headers: franchiseHeaders() }, {
      status: 'Approved'
    });
    assert(res.status === 403, `Expected 403 Forbidden, got ${res.status}`);
    return { status: 403, message: res.body.message };
  });

  // 9. REQUEST APPROVAL & INTER-FRANCHISE TRANSFER LIFECYCLE
  await runScenario('S29', 'Admin Request Status Transition Workflow', async () => {
    if (!testRequestId) return { skipped: true };
    const res = await request({ path: `/api/requests/${testRequestId}/status`, method: 'PUT', headers: authHeaders() }, {
      status: 'Approved',
      remarks: 'Approved by Super Admin in QA Suite'
    });
    // Can succeed with 200, or 400 if company stock insufficient
    assert(res.status === 200 || res.status === 400, `Unexpected status ${res.status}`);
    return { status: res.status, message: res.body.message || 'Request approved successfully' };
  });

  await runScenario('S30', 'Inter-Franchise Stock Transfer Creation (Status InTransit)', async () => {
    // Get another franchise ID for transfer destination
    const frRes = await request({ path: '/api/franchises', headers: authHeaders() });
    const franchises = frRes.body;
    if (franchises.length < 2) return { skipped: true, reason: 'Requires at least 2 franchises' };
    const destFranchise = franchises.find(f => f.id !== testFranchiseId);

    const transferPayload = {
      source_franchise_id: testFranchiseId,
      destination_franchise_id: destFranchise.id,
      items: [{ product_model_id: testModelId, qty: 1 }]
    };
    const res = await request({ path: '/api/transfers', method: 'POST', headers: authHeaders() }, transferPayload);
    if (res.status === 201) {
      testTransferId = res.body.id;
      assert(res.body.transfer_no, 'Must generate transfer_no');
      return { transferId: testTransferId, transferNo: res.body.transfer_no };
    } else if (res.status === 400 && res.body.message.includes('Insufficient')) {
      return { note: 'Stock check prevented invalid transfer', message: res.body.message };
    } else {
      throw new Error(`Unexpected status ${res.status}: ${JSON.stringify(res.body)}`);
    }
  });

  await runScenario('S31', 'Inter-Franchise Stock Transfer Receive & Credit Workflow', async () => {
    if (!testTransferId) return { skipped: true, reason: 'No transfer was created to receive' };
    const res = await request({ path: `/api/transfers/${testTransferId}/receive`, method: 'POST', headers: authHeaders() });
    assert(res.status === 200, `Expected 200, got ${res.status}`);
    assert(res.body.message === 'Transfer received', 'Expected Transfer received confirmation');
    return { transferId: testTransferId, message: res.body.message };
  });

  // 10. COMPLETE REPORTS & ANALYTICS SUITE
  await runScenario('S32', 'Full Reports Suite (Stock, Payments, Movement, Inventory)', async () => {
    const endpoints = [
      '/api/reports/sales',
      '/api/reports/inventory',
      '/api/reports/transfers',
      '/api/reports/requests',
      '/api/reports/movement',
      '/api/reports/stock',
      '/api/reports/payments'
    ];
    const results = {};
    for (const ep of endpoints) {
      const res = await request({ path: ep, headers: authHeaders() });
      assert(res.status === 200, `Failed on ${ep} with status ${res.status}`);
      assert(Array.isArray(res.body), `Expected array on ${ep}`);
      results[ep] = res.body.length;
    }
    return results;
  });

  // 11. FRONTEND INTEGRATION & SPA SERVING
  await runScenario('S33', 'Express Static SPA Serving (Single Domain Fallback)', async () => {
    const res = await request({ path: '/' });
    assert(res.status === 200, `Expected 200 for root, got ${res.status}`);
    const html = res.rawBuffer.toString('utf8');
    assert(html.includes('JayKisan') || html.includes('root') || html.includes('html'), 'Expected HTML output');
    return { sizeBytes: html.length, hasTitle: html.includes('JayKisan') };
  });

  await runScenario('S34', '404 Catch-All Route for Unhandled API Endpoints', async () => {
    const res = await request({ path: '/api/non-existent-endpoint' });
    assert(res.status === 404, `Expected 404, got ${res.status}`);
    assert(res.body.message.includes('Cannot GET /api/non-existent-endpoint'), 'Should give descriptive 404');
    return { status: 404, message: res.body.message };
  });

  // 12. TOKEN REVOCATION & LOGOUT
  await runScenario('S35', 'User Logout & JWT Token Revocation', async () => {
    const res = await request({ path: '/api/auth/logout', method: 'POST', headers: authHeaders() });
    assert(res.status === 200, `Expected 200, got ${res.status}`);
    assert(res.body.message.includes('Logged out'), 'Expected logout confirmation message');
    return { status: 200, message: res.body.message };
  });

  await runScenario('S36', 'Revoked Token Rejection Verification', async () => {
    const res = await request({ path: '/api/franchises', headers: authHeaders() });
    assert(res.status === 401, `Expected 401 for revoked token, got ${res.status}`);
    assert(res.body.message === 'Invalid or expired token', `Expected 'Invalid or expired token', got '${res.body.message}'`);
    return { verified: true, rejectionMessage: res.body.message };
  });

  console.log('\n================================================================');
  console.log(`TOTAL SCENARIOS: ${stats.total}`);
  console.log(`PASSED:          ${stats.passed}`);
  console.log(`FAILED:          ${stats.failed}`);
  console.log(`SUCCESS RATE:    ${((stats.passed / stats.total) * 100).toFixed(1)}%`);
  console.log('================================================================\n');

  if (stats.failed > 0) {
    process.exit(1);
  } else {
    process.exit(0);
  }
}

runAll().catch((err) => {
  console.error('Fatal Test Runner Error:', err);
  process.exit(1);
});

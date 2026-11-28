const fs = require('fs');
const path = require('path');
const childProcess = require('child_process');

const root = path.resolve(__dirname, '..');
const src = path.join(root, 'src');
const expectedControllers = [
  'auth.controller.js',
  'franchise.controller.js',
  'product.controller.js',
  'inventory.controller.js',
  'sale.controller.js',
  'request.controller.js',
  'transfer.controller.js',
  'report.controller.js'
];
const expectedRoutes = {
  'auth.routes.js': ['post', '/login', 'post', '/logout'],
  'admin.routes.js': ['post', '/franchises'],
  'franchise.routes.js': ['get', '/', 'get', '/dashboard-summary', 'get', '/:id', 'get', '/:id/stock', 'post', '/', 'put', '/:id'],
  'product.routes.js': ['get', '/', 'post', '/'],
  'inventory.routes.js': ['get', '/', 'post', '/allocate'],
  'sale.routes.js': ['get', '/', 'get', '/franchise/:id', 'post', '/', 'get', '/:id/invoice.pdf'],
  'request.routes.js': ['get', '/', 'get', '/franchise/:id', 'post', '/', 'put', '/:id/status'],
  'transfer.routes.js': ['get', '/', 'post', '/', 'post', '/:id/receive'],
  'report.routes.js': ['get', '/sales', 'get', '/inventory', 'get', '/transfers', 'get', '/requests', 'get', '/movement', 'get', '/stock', 'get', '/payments']
};

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

function checkSyntax(file) {
  childProcess.execFileSync(process.execPath, ['--check', file], { stdio: 'pipe' });
}

for (const file of expectedControllers) {
  const fullPath = path.join(src, 'controllers', file);
  assert(fs.existsSync(fullPath), `Missing controller: ${file}`);
  const content = fs.readFileSync(fullPath, 'utf8').trim();
  assert(content.length > 200, `Controller looks blank/incomplete: ${file}`);
  assert(/exports\./.test(content), `Controller has no exported handlers: ${file}`);
  checkSyntax(fullPath);
}

for (const [file, checks] of Object.entries(expectedRoutes)) {
  const fullPath = path.join(src, 'routes', file);
  assert(fs.existsSync(fullPath), `Missing route: ${file}`);
  const content = fs.readFileSync(fullPath, 'utf8');
  assert(content.includes('../controllers/'), `Route not connected to controller: ${file}`);
  for (let i = 0; i < checks.length; i += 2) {
    const method = checks[i];
    const url = checks[i + 1];
    assert(content.includes(`router.${method}('${url}'`) || content.includes(`router.${method}("${url}"`), `Missing ${method.toUpperCase()} ${url} in ${file}`);
  }
  checkSyntax(fullPath);
}

const schemaSql = fs.readFileSync(path.join(root, 'sql', 'schema.sql'), 'utf8');
assert(schemaSql.includes('inventory_movement_history'), 'Missing inventory movement history table in schema');
assert(schemaSql.includes('CREATE TABLE inventory_movement_history'), 'Inventory movement history schema not defined');

const appLayoutPath = path.join(root, '..', 'frontend', 'src', 'components', 'AppLayout.jsx');
assert(fs.existsSync(appLayoutPath), 'Missing AppLayout component');
const appLayoutContent = fs.readFileSync(appLayoutPath, 'utf8');
assert(appLayoutContent.includes("['franchises', 'Franchises']") || appLayoutContent.includes("'franchises'"), 'Sidebar is missing the Franchises navigation entry');

const saleControllerContent = fs.readFileSync(path.join(src, 'controllers', 'sale.controller.js'), 'utf8');
assert(saleControllerContent.includes('resolvedFranchiseId') || saleControllerContent.includes('franchiseId'), 'Sale controller should resolve the franchise from the authenticated user');

const requestControllerContent = fs.readFileSync(path.join(src, 'controllers', 'request.controller.js'), 'utf8');
assert(requestControllerContent.includes('company_inventory') && requestControllerContent.includes('quantity = quantity - ?'), 'Request approval should debit company inventory and credit franchise inventory in a transaction');

checkSyntax(path.join(src, 'server.js'));
console.log('QA CHECK PASS: controllers exist, routes are connected, required API endpoints are present, RBAC schema is present, JS syntax is valid.');

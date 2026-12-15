const assert = require('node:assert/strict');

function endpoint(value, path) {
  const url = new URL(value);
  assert.ok(['https:', 'http:'].includes(url.protocol) && !url.username && !url.password);
  assert.equal(url.pathname.replace(/\/+$/, ''), path, 'Expected URL ending in ' + (path || '/'));
  assert.ok(!url.search && !url.hash);
  return url.origin + path;
}

async function smoke(frontend, backend, log = console.log) {
  const origin = endpoint(frontend, '');
  const api = endpoint(backend, '/api/v1');
  async function check(name, url, validate, options = {}) {
    const started = Date.now();
    const response = await fetch(url, { signal: AbortSignal.timeout(60000), redirect: 'error', ...options });
    assert.ok(response.ok, name + ' HTTP ' + response.status);
    await validate(response);
    log(name + ' HTTP ' + response.status + ' in ' + (Date.now() - started) + ' ms');
  }
  await check('Vercel search page', origin + '/search', async response => {
    const html = await response.text();
    assert.match(html, /<title>NeerLink/i);
    assert.match(html, /id="root"/);
  });
  for (const [route, expected] of [['health', 'ok'], ['ready', 'ready']]) {
    await check(route, api + '/' + route, async response => {
      const body = await response.json();
      assert.equal(body.success, true);
      assert.equal(body.data.status, expected);
    });
  }
  function cors(response) {
    assert.equal(response.headers.get('access-control-allow-origin'), origin, 'Unexpected CORS origin');
    assert.equal(response.headers.get('access-control-allow-credentials'), 'true');
  }
  await check('Registration preflight', api + '/auth/register', response => {
    cors(response);
    assert.match(response.headers.get('access-control-allow-methods') || '', /\bPOST\b/i);
    assert.match(response.headers.get('access-control-allow-headers') || '', /content-type/i);
  }, { method: 'OPTIONS', headers: { Origin: origin, 'Access-Control-Request-Method': 'POST',
    'Access-Control-Request-Headers': 'content-type' } });
  await check('Zone lookup', api + '/zones?limit=1', async response => {
    cors(response);
    const body = await response.json();
    assert.ok(body.success && Array.isArray(body.data) && body.data.length === 1 &&
      body.data[0].name, 'Expected one named active zone');
  }, { headers: { Origin: origin } });
}

if (require.main === module) {
  const [frontend, api] = process.argv.slice(2);
  if (!frontend || !api) {
    console.error('Usage: npm run smoke -- <frontend-origin> <api-url-ending-in-/api/v1>');
    process.exitCode = 1;
  } else {
    smoke(frontend, api).catch(error => {
      console.error('Smoke check failed:', error.message);
      process.exitCode = 1;
    });
  }
}
module.exports = smoke;

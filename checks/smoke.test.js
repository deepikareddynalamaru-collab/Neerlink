const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const smoke = require('../scripts/smoke');

test('smoke runner checks both services and fails on downtime or CORS mismatch', async t => {
  let ready = true;
  let cors = true;
  const server = http.createServer((req, res) => {
    res.setHeader('Access-Control-Allow-Origin', cors ? origin : '*');
    res.setHeader('Access-Control-Allow-Credentials', 'true');
    if (req.url === '/search') return res.end('<title>NeerLink</title><div id="root"></div>');
    if (req.method === 'OPTIONS' && req.url === '/api/v1/auth/register') {
      res.setHeader('Access-Control-Allow-Methods', 'POST');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
      res.writeHead(204);
      return res.end();
    }
    if (req.url === '/api/v1/ready' && !ready) res.statusCode = 503;
    const data = {
      '/api/v1/ready': { status: 'ready' },
      '/api/v1/health': { status: 'ok' },
      '/api/v1/zones?limit=1': [{ name: 'Test zone' }],
    }[req.url];
    res.end(JSON.stringify({ success: true, data }));
  });
  await new Promise((resolve, reject) => server.once('error', reject).listen(0, '127.0.0.1', resolve));
  t.after(() => server.close());
  const origin = 'http://127.0.0.1:' + server.address().port;
  const results = [];
  const run = () => smoke(origin, origin + '/api/v1', line => results.push(line));
  await run();
  assert.equal(results.length, 5);
  ready = false;
  await assert.rejects(run, /503/);
  ready = true;
  cors = false;
  await assert.rejects(run, /CORS origin/);
});

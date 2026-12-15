const test = require('node:test');
const assert = require('node:assert/strict');
const readiness = require('../server/src/services/readiness');

async function probe(readyState, command) {
  const response = {
    set(key, value) { this[key] = value; },
    status(code) { this.code = code; return this; },
    json(body) { this.body = body; },
  };
  await readiness({ readyState, db: { command } })(null, response);
  assert.equal(response['Cache-Control'], 'no-store');
  return response;
}

test('a bounded database ping succeeds', async () => {
  const res = await probe(1, async (cmd, options) => {
    assert.deepEqual(cmd, { ping: 1 });
    assert.equal(options.timeoutMS, 2000);
    return { ok: 1 };
  });
  assert.equal(res.code, 200);
  assert.equal(res.body.data.status, 'ready');
});

test('disconnected database returns 503 without attempting a query', async () => {
  let called = false;
  const res = await probe(0, () => { called = true; });
  assert.equal(called, false);
  assert.equal(res.code, 503);
});

test('driver failures return 503 without exposing the error', async () => {
  const res = await probe(1, async () => { throw new Error('private details'); });
  assert.equal(res.code, 503);
  assert.equal(res.body.success, false);
  assert.doesNotMatch(JSON.stringify(res.body), /private details/);
});

test('an unsuccessful ping is never treated as ready', async () => {
  assert.equal((await probe(1, async () => ({ ok: 0 }))).code, 503);
});

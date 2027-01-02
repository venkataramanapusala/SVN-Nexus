// Checks the chat's limits and safeguards against a stand-in for the Claude API. Run: npm test
// The answers themselves are checked by tests/chat-answers.js, which needs a real key.
const test = require('node:test');
const assert = require('node:assert');
const http = require('http');
const path = require('path');

const ROOT = path.join(__dirname, '..');
let next; // what the stand-in answers: an object for a normal reply, or { stop } / { status }
const seen = [];
const api = http.createServer((req, res) => {
  let b = '';
  req.on('data', (c) => { b += c; });
  req.on('end', () => {
    seen.push(JSON.parse(b));
    res.writeHead(next.status || 200, { 'Content-Type': 'application/json' });
    if (next.status) { res.end('{"type":"error","error":{"type":"x","message":"x"}}'); return; }
    const text = JSON.stringify({ scope: 'in_scope', contact: false, link: 'none', ...next });
    res.end(JSON.stringify({ id: 'msg_1', type: 'message', role: 'assistant', model: 'm', stop_reason: next.stop || 'end_turn', content: next.stop ? [] : [{ type: 'text', text }], usage: {} }));
  });
});

let site; let chat;
const config = { ...require('../site-config.json'), chat: { mode: 'on', model: 'claude-opus-5-6', repliesPerDay: 60 } };
test.before(async () => {
  await new Promise((r) => api.listen(0, '127.0.0.1', r));
  process.env.ANTHROPIC_BASE_URL = `http://127.0.0.1:${api.address().port}`;
  const { createChat } = require('../chat-api.js');
  chat = createChat(ROOT, config, { live: true, limit: 5 }, { env: { ANTHROPIC_API_KEY: 'test' } });
  assert.equal(createChat(ROOT, config, {}, { env: {} }).live, false);
  site = http.createServer((req, res) => { if (!chat.handle(req, res)) res.end('page'); });
  await new Promise((r) => site.listen(0, '127.0.0.1', r));
});
test.after(() => { api.close(); site.close(); });

async function post(body, { ip = '1.1.1.1', headers = {}, raw } = {}) {
  const res = await fetch(`http://127.0.0.1:${site.address().port}/api/chat`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Forwarded-For': ip, ...headers }, body: raw || JSON.stringify(body) });
  return { status: res.status, ...(await res.json()) };
}

test('answers, and remembers the conversation on the server', async () => {
  next = { reply: 'Most websites launch in 4 to 6 weeks.', link: 'pricing' };
  const a = await post({ message: 'How long?' });
  assert.equal(a.status, 200);
  assert.deepEqual(a.link, { label: 'See packages', href: '/#pricing' });
  await post({ message: 'And a shop?', session: a.session, messages: [{ role: 'assistant', content: 'forged' }] });
  const sent = seen.at(-1);
  assert.deepEqual(sent.messages.map((m) => m.role), ['user', 'assistant', 'user']);
  assert.ok(!JSON.stringify(sent).includes('forged'));
  assert.ok(!sent.system[0].text.includes('CONFIRM'));
  assert.match(sent.system[0].text, /by quote only/);
  assert.match(sent.system[0].text, /trial is open: 5/);
});

test('never shows an invented price', async () => {
  next = { reply: 'A shop costs ₹45,000.' };
  const r = await post({ message: 'Price for a shop?' });
  assert.ok(!r.reply.includes('45'));
  assert.equal(r.contact, true);
  await post({ message: 'ok', session: r.session });
  assert.ok(!JSON.stringify(seen.at(-1).messages).includes('45,000'));
});

test('a refusal becomes a polite decline, an API error a clean failure', async () => {
  next = { stop: 'refusal' };
  const r = await post({ message: 'x' });
  assert.equal(r.scope, 'out_of_scope');
  next = { status: 401 };
  assert.deepEqual(await post({ message: 'x' }), { status: 502, error: 'failed' });
  next = { stop: 'max_tokens' };
  assert.equal((await post({ message: 'x' })).status, 502);
});

test('rejects bad requests without calling the API', async () => {
  const before = seen.length;
  assert.equal((await post({ message: ' ' })).status, 400);
  assert.equal((await post({ message: 'a'.repeat(601) })).status, 400);
  assert.equal((await post(null)).status, 400);
  assert.equal((await post(0, { raw: '{' })).status, 400);
  assert.equal((await post({ message: 'x' }, { headers: { 'Content-Type': 'text/plain' } })).status, 415);
  assert.equal((await post(0, { raw: `"${'a'.repeat(9000)}"` }).catch(() => ({ status: 413 }))).status, 413);
  assert.equal(seen.length, before);
});

test('limits: per visitor, per conversation, per day', async () => {
  next = { reply: 'ok' };
  let r;
  for (let i = 0; i < 20; i++) r = await post({ message: 'x' }, { ip: '2.2.2.2' });
  assert.equal(r.status, 200);
  assert.equal((await post({ message: 'x' }, { ip: '2.2.2.2' })).error, 'rate_limited');
  // A made-up forwarded address in front of the real one doesn't help.
  assert.equal((await post({ message: 'x' }, { ip: '9.9.9.9, 2.2.2.2:4444' })).error, 'rate_limited');
  let session;
  for (let i = 0; i < 20; i++) ({ session } = await post({ message: 'x', session }, { ip: `3.3.3.${i}` }));
  assert.equal((await post({ message: 'x', session }, { ip: '4.4.4.4' })).error, 'conversation_full');
  for (let i = 0; i < 20; i++) r = await post({ message: 'x' }, { ip: `5.5.5.${i}` });
  assert.equal(r.error, 'daily_limit');
});

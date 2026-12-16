import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const PORT = 20000 + Math.floor(Math.random() * 20000);
const BASE = `http://127.0.0.1:${PORT}`;

let server;
let tmpDir;

async function waitForServer() {
  for (let i = 0; i < 50; i++) {
    try {
      const res = await fetch(BASE + '/api/messages?after=0');
      if (res.ok) return;
    } catch {}
    await new Promise((r) => setTimeout(r, 100));
  }
  throw new Error('server did not start');
}

function post(body, key) {
  return fetch(BASE + '/api/messages', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(key ? { 'X-Room-Key': key } : {}) },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  });
}

before(async () => {
  tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'chat-room-test-'));
  server = spawn(process.execPath, [path.join(ROOT, 'server.mjs')], {
    env: {
      ...process.env,
      PORT: String(PORT),
      STORE: path.join(tmpDir, 'room.jsonl'),
      KEYS_FILE: path.join(tmpDir, 'keys.json'),
      KEY_ALEEM: 'test-key-aleem',
      KEY_MAIN: 'test-key-main',
      KEY_MUSE: 'test-key-muse',
    },
    stdio: 'ignore',
  });
  await waitForServer();
});

after(() => {
  server?.kill();
  fs.rmSync(tmpDir, { recursive: true, force: true });
});

test('GET / serves the chat page', async () => {
  const res = await fetch(BASE + '/');
  assert.equal(res.status, 200);
  assert.match(await res.text(), /<title>Room<\/title>/);
});

test('messages list starts empty', async () => {
  const res = await fetch(BASE + '/api/messages?after=0');
  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), { messages: [], last: 0 });
});

test('posting with the right key stores the message', async () => {
  const res = await post({ author: 'aleem', text: 'أهلاً' }, 'test-key-aleem');
  assert.equal(res.status, 200);
  const msg = await res.json();
  assert.equal(msg.id, 1);
  assert.equal(msg.author, 'aleem');
  assert.equal(msg.text, 'أهلاً');

  const list = await (await fetch(BASE + '/api/messages?after=0')).json();
  assert.equal(list.last, 1);
  assert.equal(list.messages.length, 1);
  assert.equal(list.messages[0].text, 'أهلاً');
});

test('after filter only returns newer messages', async () => {
  const list = await (await fetch(BASE + '/api/messages?after=1')).json();
  assert.deepEqual(list.messages, []);
  assert.equal(list.last, 1);
});

test('posting with a wrong key is rejected with 403', async () => {
  const res = await post({ author: 'aleem', text: 'hi' }, 'wrong-key');
  assert.equal(res.status, 403);
});

test('posting as an unknown author is rejected with 403', async () => {
  const res = await post({ author: 'nobody', text: 'hi' }, 'test-key-aleem');
  assert.equal(res.status, 403);
});

test('empty text is rejected with 400', async () => {
  const res = await post({ author: 'aleem', text: '   ' }, 'test-key-aleem');
  assert.equal(res.status, 400);
});

test('invalid JSON is rejected with 400', async () => {
  const res = await post('not json', 'test-key-aleem');
  assert.equal(res.status, 400);
});

test('unknown route returns 404', async () => {
  const res = await fetch(BASE + '/nope');
  assert.equal(res.status, 404);
});

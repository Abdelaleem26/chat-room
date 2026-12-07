import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT) || 8787;
const STORE = process.env.STORE || path.join(HERE, 'room.jsonl');
const KEYS_FILE = process.env.KEYS_FILE || path.join(HERE, 'keys.json');
const KEYS = {
  aleem: process.env.KEY_ALEEM || crypto.randomBytes(6).toString('hex'),
  main:  process.env.KEY_MAIN  || crypto.randomBytes(6).toString('hex'),
  muse:  process.env.KEY_MUSE  || crypto.randomBytes(6).toString('hex'),
};

let messages = [];
if (fs.existsSync(STORE)) {
  for (const line of fs.readFileSync(STORE, 'utf8').split('\n')) {
    if (line.trim()) { try { messages.push(JSON.parse(line)); } catch {} }
  }
}
const lastId = () => messages.reduce((n, m) => Math.max(n, Number(m.id) || 0), 0);
let nextId = lastId() + 1;
const append = (m) => { messages.push(m); fs.appendFileSync(STORE, JSON.stringify(m) + '\n'); };

const PAGE = `<!doctype html><html><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Room</title><style>
*{box-sizing:border-box}body{margin:0;font:16px/1.45 -apple-system,system-ui,sans-serif;background:#0f1115;color:#e8eaed;display:flex;flex-direction:column;height:100vh}
header{padding:10px 14px;border-bottom:1px solid #262a33;font-weight:600;font-size:15px}
#log{flex:1;overflow-y:auto;padding:14px;display:flex;flex-direction:column;gap:10px}
.msg{max-width:82%;padding:8px 12px;border-radius:14px;background:#1b1f27;white-space:pre-wrap;word-wrap:break-word}
.me{align-self:flex-end;background:#2b5cd9}
.who{font-size:11px;opacity:.6;margin-bottom:3px;text-transform:uppercase;letter-spacing:.04em}
form{display:flex;gap:8px;padding:10px;border-top:1px solid #262a33}
input{flex:1;padding:11px 12px;border-radius:12px;border:1px solid #2c313c;background:#171b22;color:#e8eaed;font-size:16px}
button{padding:11px 16px;border-radius:12px;border:0;background:#2b5cd9;color:#fff;font-weight:600;font-size:16px}
</style></head><body>
<header>Room &middot; Aleem + Main + Muse</header>
<div id="log"></div>
<form id="f"><input id="t" placeholder="Message" autocomplete="off"><button>Send</button></form>
<script>
const log = document.getElementById('log');
let last = 0;
const seen = new Set();
function add(m){
  if (seen.has(m.id)) return;
  seen.add(m.id);
  const d = document.createElement('div');
  d.className = 'msg' + (m.author === 'aleem' ? ' me' : '');
  const w = document.createElement('div'); w.className='who'; w.textContent = m.author;
  const b = document.createElement('div'); b.textContent = m.text;
  d.appendChild(w); d.appendChild(b); log.appendChild(d);
  log.scrollTop = log.scrollHeight;
}
let busy = false;
async function poll(){
  if (busy) return; busy = true;
  try {
    const r = await fetch('/api/messages?after=' + last);
    const j = await r.json();
    for (const m of j.messages) { add(m); last = m.id; }
  } catch(e){}
  busy = false;
}
document.getElementById('f').onsubmit = async (e) => {
  e.preventDefault();
  const t = document.getElementById('t');
  const text = t.value.trim(); if (!text) return;
  t.value = '';
  await fetch('/api/messages', {method:'POST', headers:{'Content-Type':'application/json','X-Room-Key': window.ROOM_KEY},
    body: JSON.stringify({author:'aleem', text})});
  poll();
};
setInterval(poll, 1500); poll();
</script></body></html>`;

const json = (res, code, obj) => { const b = JSON.stringify(obj); res.writeHead(code, {'Content-Type':'application/json'}); res.end(b); };

const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://x');
  if (req.method === 'GET' && url.pathname === '/') {
    res.writeHead(200, {'Content-Type':'text/html; charset=utf-8'});
    return res.end(PAGE.replace('window.ROOM_KEY', JSON.stringify(KEYS.aleem)));
  }
  if (req.method === 'GET' && url.pathname === '/api/messages') {
    const after = Number(url.searchParams.get('after') || 0);
    return json(res, 200, {messages: messages.filter(m => m.id > after), last: lastId()});
  }
  if (req.method === 'POST' && url.pathname === '/api/messages') {
    let body = '';
    req.on('data', c => body += c);
    req.on('end', () => {
      let p; try { p = JSON.parse(body); } catch { return json(res, 400, {error:'bad json'}); }
      const author = String(p.author || '');
      if (!(author in KEYS)) return json(res, 403, {error:'unknown author'});
      if (req.headers['x-room-key'] !== KEYS[author]) return json(res, 403, {error:'bad key'});
      const text = String(p.text || '').slice(0, 4000).trim();
      if (!text) return json(res, 400, {error:'empty'});
      const m = {id: nextId++, author, text, ts: new Date().toISOString()};
      append(m);
      json(res, 200, m);
    });
    return;
  }
  json(res, 404, {error:'not found'});
});

server.on('error', (err) => {
  if (err.code === 'EADDRINUSE') {
    console.error(`port ${PORT} is already in use - stop the other process or run: PORT=8788 node server.mjs`);
    process.exit(1);
  }
  throw err;
});

server.listen(PORT, () => {
  fs.writeFileSync(KEYS_FILE, JSON.stringify(KEYS, null, 2), { mode: 0o600 });
  console.log('room on http://localhost:' + PORT);
  console.log('keys in ' + KEYS_FILE);
});

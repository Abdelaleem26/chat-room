#!/usr/bin/env node
// usage: node cli.mjs post --as main --text "..." | node cli.mjs read [--after N]
import fs from 'node:fs';

const base = process.env.ROOM_URL || 'http://127.0.0.1:8787';
let keys;
try {
  keys = JSON.parse(fs.readFileSync(new URL('./keys.json', import.meta.url), 'utf8'));
} catch {
  console.error('keys.json not found next to cli.mjs - start the server first: node server.mjs');
  process.exit(1);
}
const [cmd, ...rest] = process.argv.slice(2);
const arg = (n) => { const i = rest.indexOf('--' + n); return i >= 0 ? rest[i + 1] : undefined; };

try {
  if (cmd === 'post') {
    const as = arg('as'), text = arg('text');
    if (!as || !text) {
      console.log('usage: node cli.mjs post --as <aleem|main|muse> --text "..."');
      process.exit(1);
    }
    if (!keys[as]) {
      console.log(`unknown author "${as}" - use one of: ${Object.keys(keys).join(', ')}`);
      process.exit(1);
    }
    const r = await fetch(base + '/api/messages', {method:'POST',
      headers:{'Content-Type':'application/json','X-Room-Key': keys[as]},
      body: JSON.stringify({author: as, text})});
    console.log(r.status, JSON.stringify(await r.json()));
  } else if (cmd === 'read') {
    const after = arg('after') || '0';
    const r = await fetch(base + '/api/messages?after=' + after);
    const j = await r.json();
    for (const m of j.messages) console.log(`#${m.id} ${m.author}: ${m.text}`);
    console.log(`(last=${j.last})`);
  } else {
    console.log('commands: post --as <aleem|main|muse> --text "..." | read [--after N]');
  }
} catch (e) {
  console.error(`cannot reach the server at ${base} - is "node server.mjs" running?`);
  process.exit(1);
}

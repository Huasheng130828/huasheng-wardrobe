// Validate huasheng-wardrobe pet packs: JSON, slot counts, referenced webm files exist, ids unique.
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const PETS = join(ROOT, 'pets');
let bad = 0;
const fail = (m) => { console.log('  ✗ ' + m); bad += 1; };
const ids = new Set();
for (const file of readdirSync(PETS).filter((f) => f.endsWith('-config.json')).sort()) {
  const kind = file.replace(/-config\.json$/, '');
  const dir = join(PETS, kind + '-animation');
  let cfg;
  try { cfg = JSON.parse(readFileSync(join(PETS, file), 'utf8')); } catch (e) { fail(`${file}: JSON ${e.message}`); continue; }
  const names = new Set();
  const add = (arr, label) => { if (!Array.isArray(arr)) { fail(`${kind}: ${label} not array`); return; } for (const n of arr) { if (typeof n !== 'string') fail(`${kind}: bad name in ${label}`); else names.add(n); } };
  const a = cfg.animations || {};
  add(a.idle, 'idle'); add(a.turn, 'turn'); add(a.drag, 'drag'); add(a.clicks, 'clicks');
  for (const act of a.moves?.actions ?? []) add([act.name], 'moves');
  for (const c of a.categories ?? []) add(c.actions, 'categories/' + c.id);
  if (!Array.isArray(a.events?.workStatus) || a.events.workStatus.length !== 6) fail(`${kind}: workStatus must be 6 groups`);
  else a.events.workStatus.forEach((g, i) => add(g, 'workStatus[' + i + ']'));
  if (!Array.isArray(a.events?.balance) || a.events.balance.length !== 6) fail(`${kind}: balance must be 6 groups`);
  else a.events.balance.forEach((g, i) => add(g, 'balance[' + i + ']'));
  for (const s of a.sleep ?? []) { add(s.start, 'sleep.start'); add(s.loop, 'sleep.loop'); add(s.end, 'sleep.end'); }
  const missing = [...names].filter((n) => !existsSync(join(dir, n + '.webm')));
  for (const m of missing) fail(`${kind}: missing ${m}.webm`);
  const files = readdirSync(dir).filter((f) => f.endsWith('.webm'));
  const unused = files.map((f) => f.replace(/\.webm$/, '')).filter((n) => !names.has(n));
  for (const p of cfg.pets ?? []) { if (ids.has(p.id)) fail(`${kind}: duplicate pet id ${p.id}`); ids.add(p.id); }
  console.log(`${bad ? '' : '✓ '}${kind}: ${files.length} webm, ${names.size} referenced, unused=[${unused.join(',')}]`);
}
console.log(bad ? `FAILED: ${bad} problem(s)` : 'ALL PACKS OK');
process.exit(bad ? 1 : 0);

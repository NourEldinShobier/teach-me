// Validates a narrated lesson folder and prints its narration text as JSON. Usage: node extract.mjs <lesson-dir>
// Each *.html with data-lesson is one lesson; its content/ script tags are its scenes.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import vm from 'node:vm';

const root = process.argv[2];
if (!root) { console.error('usage: extract.mjs <lesson-dir>'); process.exit(2); }
const config = JSON.parse(readFileSync(join(root, 'lesson.json'), 'utf8'));
const out = {}, errors = [];

for (const file of readdirSync(root).filter(f => f.endsWith('.html'))) {
  const html = readFileSync(join(root, file), 'utf8');
  const id = /<body[^>]*\bdata-lesson="([^"]+)"/.exec(html)?.[1];
  if (!id) continue;
  if (!/^[\w-]+$/.test(id)) { errors.push(`${file}: lesson id must be letters, digits, - or _`); continue; }
  const ctx = vm.createContext({ window: {} });
  // Runs lesson content the agent just wrote. vm is not a sandbox: never run a downloaded lesson folder.
  for (const [, src] of html.matchAll(/<script src="(content\/[^"]+)"/g))
    vm.runInContext(readFileSync(join(root, src), 'utf8'), ctx, { filename: src });
  const scenes = ctx.window.SCENES || [], seen = new Set(), covered = new Set();
  if (!scenes.length) errors.push(`${file}: no scenes`);
  for (const s of scenes) {
    if (!/^[\w-]+$/.test(s.id || '') || seen.has(s.id)) errors.push(`${id}: missing, unsafe or duplicate scene id ${s.id}`);
    seen.add(s.id);
    if (!s.steps?.length || !s.title || !s.chapter) errors.push(`${id}/${s.id}: needs chapter, title, steps`);
    if ((s.steps || []).some(x => typeof x !== 'string' || !x.trim())) errors.push(`${id}/${s.id}: every step is a non-empty string`);
    (s.pages || []).forEach(p => covered.add(p));
    for (const q of [].concat(s.quiz || []))
      if (q.options && !(q.answer >= 0 && q.answer < q.options.length)) errors.push(`${id}/${s.id}: quiz answer index`);
  }
  const pages = +(/\bdata-pages="(\d+)"/.exec(html)?.[1] || 0);
  for (let p = 1; p <= pages; p++) if (!covered.has(p)) errors.push(`${id}: page ${p} not covered`);
  out[id] = scenes.map(s => ({ id: s.id, steps: s.steps || [] }));
}
if (!Object.keys(out).length) errors.push('no lesson page (*.html with data-lesson) found');

// translations: narration/<voice>.json = { sceneId: [sentence, ...] } for every voice after the first
const translations = {};
for (const v of config.voices.slice(1)) {
  const file = join(root, 'narration', `${v.id}.json`);
  if (!existsSync(file)) { errors.push(`narration/${v.id}.json is missing`); continue; }
  const t = translations[v.id] = JSON.parse(readFileSync(file, 'utf8').replace(/^﻿/, ''));
  for (const [lid, scenes] of Object.entries(out)) for (const s of scenes) {
    const lines = t[s.id];
    if (!lines) errors.push(`narration/${v.id}.json: ${lid}/${s.id} missing`);
    else if (lines.length !== s.steps.length || lines.some(x => !x?.trim())) errors.push(`narration/${v.id}.json: ${s.id} needs ${s.steps.length} non-empty sentences`);
  }
}
if (errors.length) { console.error(errors.join('\n')); process.exit(1); }
console.log(JSON.stringify({ lessons: out, translations }));

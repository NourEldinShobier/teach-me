// Renders every scene at its last step: page errors, content outside the 1280x720 stage, screenshots.
// Usage: node render.mjs <lesson-dir> [shots-dir]. Run from a folder with playwright-core installed; needs Google Chrome.
import { mkdirSync, readdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const root = resolve(process.argv[2]), shots = resolve(process.argv[3] || join(root, '.shots'));
const require = createRequire(join(process.cwd(), 'x.js'));
let chromium;
for (const name of ['playwright-core', 'playwright']) try { ({ chromium } = require(name)); break; } catch { }
if (!chromium) { console.error('install playwright-core in the current folder: npm i playwright-core'); process.exit(2); }
mkdirSync(shots, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome' });
const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
const problems = [];
page.on('pageerror', e => problems.push(`page error: ${e.message}`));
page.on('console', m => ['error', 'warning'].includes(m.type()) && problems.push(`console: ${m.text()}`));
for (const file of readdirSync(root).filter(f => f.endsWith('.html') && /data-lesson=/.test(readFileSync(join(root, f), 'utf8')))) {
  await page.goto(pathToFileURL(join(root, file)).href);
  const count = await page.evaluate(() => window.__player.SCENES.length);
  for (let n = 0; n < count; n++) {
    const info = await page.evaluate(n => {
      const p = window.__player;
      p.seekScene(n, p.timing[n].steps.at(-1).t + .001);
      document.querySelector('.overlay')?.remove();
      return { id: p.SCENES[n].id, audio: !!p.timing[n].src };
    }, n);
    await page.waitForTimeout(1200);
    const out = await page.evaluate(() => {
      const s = document.querySelector('#stage').getBoundingClientRect();
      return [...document.querySelectorAll('.scene *:not(style)')].filter(e => {
        const r = e.getBoundingClientRect();
        return r.width && !e.closest('.hidden') && (r.left < s.left - 2 || r.right > s.right + 2 || r.top < s.top - 2 || r.bottom > s.bottom + 2);
      }).map(e => e.getAttribute('class') || e.tagName).slice(0, 5);
    });
    if (out.length) problems.push(`${file}/${info.id}: outside the stage: ${out.join(', ')}`);
    if (!info.audio) problems.push(`${file}/${info.id}: no audio`);
    await page.screenshot({ path: join(shots, `${file.replace('.html', '')}-${info.id}.png`) });
  }
}
await browser.close();
console.log(problems.length ? problems.join('\n') : `ok, screenshots in ${shots}`);
process.exit(problems.length ? 1 : 0);

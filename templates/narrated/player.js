/* Narrated lesson player: audio-synced scenes you can pause and play with. No deps, works from file://.
   Scenes come from content/*.js (window.SCENES), voices and timings from audio/<lesson>/manifest.js
   (window.AUDIO[lesson] = [{id,label,lang,scenes}], written by scripts/narrated/narrate.py).
   Scene contract: references/narrated.md in the teach-me plugin. */
(() => {
'use strict';
const LID = document.body.dataset.lesson;
const SCENES = window.SCENES || [];
const VOICES = (window.AUDIO || {})[LID] || [];
const $ = (s, r = document) => r.querySelector(s);
const h = (tag, attrs = {}, html) => {
  const e = document.createElement(tag);
  for (const k in attrs) e.setAttribute(k, attrs[k]);
  if (html != null) e.innerHTML = html;
  return e;
};
const store = JSON.parse(localStorage.getItem('tm-narrated-' + LID) || '{}');
store.done ||= {}; store.quiz ||= {};
const save = () => localStorage.setItem('tm-narrated-' + LID, JSON.stringify(store));

/* ----- timings (estimated when a scene has no audio yet) ----- */
// [de:der Hund] in a sentence = spoken by the German voice
const plain = s => s.replace(/\[([a-z]{2,3}):([^\]]+)\]/g, '$2');
const estimate = SCENES.map(sc => {
  let t = 0;
  const steps = sc.steps.map(s => {
    const words = [];
    s.split(/(\[[a-z]{2,3}:[^\]]+\])/).forEach(part => {
      const m = /^\[([a-z]{2,3}):([^\]]+)\]$/.exec(part);
      (m ? m[2] : part).split(/\s+/).filter(Boolean).forEach(w => words.push(m ? [w + ' ', 0, 0, m[1]] : [w + ' ', 0, 0]));
    });
    words.forEach((w, i) => { w[1] = t + i / 2.6; w[2] = t + (i + 1) / 2.6; });
    const d = words.length / 2.6 + .5, st = { t, d, words }; t += d; return st;
  });
  return { src: null, dur: t, steps };
});
/* per voice, per scene: null (missing or stale) falls back to the first voice */
const tracks = VOICES.map(v => SCENES.map(sc => {
  const a = v.scenes[sc.id];
  if (a && a.steps.length !== sc.steps.length) { console.warn('stale audio for', v.id, sc.id); return null; }
  return a || null;
}));
let voice = Math.max(0, VOICES.findIndex(v => v.id === localStorage.getItem('tm-voice-' + LID)));
const timing = [], starts = []; let TOTAL = 0;
function retime() {
  TOTAL = 0;
  SCENES.forEach((_, n) => {
    timing[n] = tracks[voice]?.[n] || tracks[0]?.[n] || estimate[n];
    starts[n] = TOTAL; TOTAL += timing[n].dur;
  });
}
retime();
/* language of what is heard now: the chosen voice, or the first voice when it fell back */
const langOf = n => (tracks[voice]?.[n] ? VOICES[voice] : VOICES[0])?.lang || document.documentElement.lang || 'en';
const dirOf = lang => (/^(ar|arz|he|fa|ur)\b/.test(lang) ? 'rtl' : 'ltr');
const esc = t => t.replace(/&/g, '&amp;').replace(/</g, '&lt;');
const wordsHtml = words => words.map(w => `<span${w[3] ? ` class="fl" lang="${esc(w[3])}"` : ''}>${esc(w[0])}</span>`).join('');

/* ----- shell ----- */
const ICON = {
  play: '<svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg>',
  pause: '<svg viewBox="0 0 24 24"><path d="M6 5h4v14H6zm8 0h4v14h-4z"/></svg>',
  prev: '<svg viewBox="0 0 24 24"><path d="M6 6h2v12H6zm3.500 6 8.5 6V6z"/></svg>',
  next: '<svg viewBox="0 0 24 24"><path d="M16 6h2v12h-2zM6 18l8.500-6L6 6z"/></svg>',
  menu: '<svg viewBox="0 0 24 24"><path d="M3 6h18v2H3zm0 5h18v2H3zm0 5h18v2H3z"/></svg>'
};
const app = h('div', { id: 'app' }, `
  <header id="top"><button class="ib" id="menu" aria-label="Chapters">${ICON.menu}</button>
    <h1>${document.title}</h1><span class="sp"></span><a class="ib" href="index.html" style="text-decoration:none;color:inherit">All lessons</a></header>
  <nav id="side" aria-label="Chapters"></nav>
  <main id="view"><div id="stage"></div></main>
  <div id="cap" aria-live="off"><p></p></div>
  <footer id="bar">
    <div id="track" role="slider" tabindex="0" aria-label="Seek" aria-valuemin="0" aria-valuemax="${Math.round(TOTAL)}"><div class="rail"><div class="fill"></div></div><div class="knob"></div><div id="tip"></div></div>
    <div id="ctl">
      <button class="ib" id="play" aria-label="Play">${ICON.play}</button>
      <button class="ib" id="prev" aria-label="Previous sentence">${ICON.prev}</button>
      <button class="ib" id="next" aria-label="Next sentence">${ICON.next}</button>
      <button class="ib" id="replay">Replay scene</button>
      <span id="time"></span><span class="sp"></span>
      <select id="speed" aria-label="Speed">${[.75, 1, 1.15, 1.3, 1.5, 1.75, 2].map(v => `<option value="${v}">${v}×</option>`).join('')}</select>
      <select id="voice" aria-label="Narration voice" hidden>${VOICES.map((v, i) => `<option value="${i}">${esc(v.label)}</option>`).join('')}</select>
      <button class="ib" id="ccbtn">Captions</button>
      <button class="ib" id="trbtn">Transcript</button>
      <button class="ib" id="srcbtn">Source page</button>
    </div>
  </footer>
  <aside id="drawer"><header><span id="dtitle"></span><button class="ib" id="dclose" aria-label="Close">✕</button></header><div class="body"></div></aside>`);
document.body.append(app);
const stage = $('#stage'), view = $('#view'), capP = $('#cap p'), track = $('#track');
const pill = h('div', { id: 'pill' }); view.append(pill);

let scale = 1;
new ResizeObserver(() => {
  scale = Math.min((view.clientWidth - 12) / 1280, (view.clientHeight - 8) / 720);
  stage.style.transform = `scale(${scale}) translate(-50%,-50%)`;
}).observe(view);

/* ----- clock: real <audio> or silent timer ----- */
const audio = new Audio();
let rate = +store.rate || 1, playing = false, cur = 0, step = -1, pos = 0, last = 0;
const tm = () => timing[cur];
const nowT = () => pos;
function seekClock(t) {
  pos = Math.max(0, Math.min(t, tm().dur));
  if (tm().src) { try { audio.currentTime = pos; } catch { } }
}
function loadClock() {
  audio.pause(); pos = 0;
  if (tm().src) { audio.src = tm().src; audio.playbackRate = rate; } else audio.removeAttribute('src');
}

/* ----- kit given to scenes ----- */
let timers = [], root = null, svg = null, liveStep = false;
const clearTimers = () => { timers.forEach(clearTimeout); timers = []; };
const rectIn = el => {               // element box in stage coordinates
  const a = el.getBoundingClientRect(), s = stage.getBoundingClientRect(), k = s.width / 1280 || 1;
  return { x: (a.left - s.left) / k, y: (a.top - s.top) / k, w: a.width / k, h: a.height / k };
};
const kit = {
  get live() { return liveStep; },   // true when playback just advanced by one sentence
  get playing() { return playing; },
  wait(ms, fn) { timers.push(setTimeout(fn, ms / rate)); },
  pause: () => pause(),
  /* memory column (axis 'y') or strip ('x'). Blocks: {id,size,label,sub,cls}. Keyed by id, so changes animate. */
  mem(el, { total, axis = 'y' } = {}) {
    el.classList.add('mem');
    const map = new Map();
    const api = blocks => {
      const sum = total || blocks.reduce((a, b) => a + b.size, 0);
      let off = 0; const seen = new Set();
      for (const b of blocks) {
        let n = map.get(b.id);
        const fresh = !n;
        if (fresh) { n = h('div', { 'data-id': b.id }); map.set(b.id, n); el.append(n); }
        const p = off / sum * 100, s = b.size / sum * 100; off += b.size; seen.add(b.id);
        n.style.cssText = axis === 'y' ? `top:${p}%;height:${s}%;left:0;width:100%` : `left:${p}%;width:${s}%;top:0;height:100%`;
        n.className = 'blk ' + (b.cls || '') + (fresh ? ' enter' : '');
        const html = (b.label ?? '') + (b.sub ? `<small>${b.sub}</small>` : '');
        if (n.innerHTML !== html) n.innerHTML = html;
        if (fresh) { n.getBoundingClientRect(); n.classList.remove('enter'); }
      }
      for (const [id, n] of map) if (!seen.has(id)) { map.delete(id); n.style.opacity = 0; setTimeout(() => n.remove(), 450); }
      return map;
    };
    api.get = id => map.get(id);
    return api;
  },
  /* curved arrow between two elements. from/to side: 'l','r','t','b'. Same id replaces. */
  link(from, to, { id = 'a', fs = 'r', ts = 'l', color } = {}) {
    if (!from || !to) return;
    if (!svg) {
      svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); svg.classList.add('links');
      svg.innerHTML = '<defs></defs>'; root.append(svg);
    }
    const pt = (el, side) => { const r = rectIn(el); return { l: [r.x, r.y + r.h / 2, -1, 0], r: [r.x + r.w, r.y + r.h / 2, 1, 0], t: [r.x + r.w / 2, r.y, 0, -1], b: [r.x + r.w / 2, r.y + r.h, 0, 1] }[side]; };
    const make = () => {
      const [x1, y1, dx1, dy1] = pt(from, fs), [x2, y2, dx2, dy2] = pt(to, ts);
      const k = Math.max(36, Math.hypot(x2 - x1, y2 - y1) * .4), col = color || 'var(--accent)';
      const g = document.createElementNS(svg.namespaceURI, 'g'); g.dataset.id = id;
      const ex = x2 + dx2 * 3, ey = y2 + dy2 * 3;
      g.innerHTML = `<path class="draw" pathLength="1" style="stroke:${col}" d="M${x1} ${y1}C${x1 + dx1 * k} ${y1 + dy1 * k} ${x2 + dx2 * k} ${y2 + dy2 * k} ${ex} ${ey}"/>
        <circle cx="${x2 + dx2 * 3}" cy="${y2 + dy2 * 3}" r="5" style="fill:${col}"/>`;
      svg.querySelector(`g[data-id="${id}"]`)?.remove(); svg.append(g);
    };
    this.unlink(id);
    kit.wait(liveStep ? 450 : 60, make);   // let entrance transitions settle before measuring
  },
  unlink(id) { if (!svg) return; if (id) svg.querySelector(`g[data-id="${id}"]`)?.remove(); else svg.querySelectorAll('g').forEach(g => g.remove()); },
  /* token flying from one element to another (decorative; end state must be set by draw) */
  fly(from, to, label, { delay = 0, color } = {}) {
    if (!from || !to) return;
    kit.wait(delay, () => {
      const a = rectIn(from), b = rectIn(to), n = h('div', { class: 'fly' }, label);
      if (color) n.style.background = color;
      root.append(n);
      const at = r => `translate(${r.x + r.w / 2 - n.offsetWidth / 2}px,${r.y + r.h / 2 - n.offsetHeight / 2}px)`;
      n.style.left = n.style.top = '0';
      n.animate([{ transform: at(a), opacity: 0 }, { transform: at(a), opacity: 1, offset: .15 }, { transform: at(b), opacity: 1, offset: .85 }, { transform: at(b), opacity: 0 }],
        { duration: 1100 / rate, easing: 'cubic-bezier(.45,0,.2,1)', fill: 'forwards' }).onfinish = () => n.remove();
    });
  },
  count(el, to, ms = 700) {
    cancelAnimationFrame(el._raf);
    const from = parseFloat(el.textContent.replace(/[^\d.-]/g, '')) || 0;
    if (!liveStep) { el.textContent = to; return; }
    const t0 = performance.now();
    const f = t => { const k = Math.min(1, (t - t0) / ms); el.textContent = Math.round(from + (to - from) * (1 - (1 - k) ** 3)); if (k < 1) el._raf = requestAnimationFrame(f); };
    el._raf = requestAnimationFrame(f);
  },
  confetti(at) {
    const r = at ? rectIn(at) : { x: 640, y: 360, w: 0, h: 0 };
    for (let i = 0; i < 36; i++) {
      const c = h('i', { class: 'confetti' });
      c.style.cssText = `left:${r.x + r.w / 2}px;top:${r.y + r.h / 2}px;background:var(--p${1 + i % 6});--dx:${(Math.random() - .5) * 520}px;--dy:${Math.random() * 260 - 190}px;--r:${Math.random() * 720}deg`;
      stage.append(c); setTimeout(() => c.remove(), 1200);
    }
  }
};

/* ----- scene + step rendering ----- */
const inRange = (spec, i) => spec.trim().split(/\s+/).some(p => { const [a, b] = p.split('-'); return b === undefined ? i === +a : i >= +a && i <= (b === '' ? 1e9 : +b); });
function applyData(i) {
  root.querySelectorAll('[data-at]').forEach(e => e.classList.toggle('hidden', i < +e.dataset.at || (e.dataset.until !== undefined && i > +e.dataset.until)));
  root.querySelectorAll('[data-until]:not([data-at])').forEach(e => e.classList.toggle('hidden', i > +e.dataset.until));
  root.querySelectorAll('[data-on]').forEach(e => e.classList.toggle('on', inRange(e.dataset.on, i)));
}
function buildScene(n) {
  clearTimers(); svg = null; cur = n; step = -1;
  const sc = SCENES[n];
  stage.querySelectorAll('.scene,.overlay').forEach(e => e.remove());
  pill.classList.remove('show');
  root = h('section', { class: 'scene', id: 's-' + sc.id, 'aria-label': sc.title }, sc.html || '');
  if (sc.css) root.prepend(h('style', {}, sc.css));
  root.querySelectorAll('[data-at]').forEach(e => e.classList.add('hidden'));
  stage.append(root);
  try { sc.init?.(root, kit); } catch (e) { console.error(sc.id, 'init', e); }
  loadClock(); voiceState();
  $('#side .cur')?.classList.remove('cur');
  const b = $(`#side [data-n="${n}"]`); b.classList.add('cur'); b.scrollIntoView({ block: 'nearest' });
  location.replace('#' + sc.id);
  if ($('#drawer').classList.contains('open')) fillDrawer();
}
function setStep(i, live) {
  if (i === step) return;
  clearTimers(); stage.querySelectorAll('.fly').forEach(e => e.remove());
  liveStep = live && i === step + 1; step = i;
  applyData(i);
  try { SCENES[cur].draw?.(root, i, kit); } catch (e) { console.error(SCENES[cur].id, 'draw', i, e); }
  caption();
  document.querySelectorAll('#drawer .line').forEach((l, k) => l.classList.toggle('cur', k === i));
}
/* plain inline spans in one paragraph, so the bidi algorithm orders mixed-direction text */
function caption() {
  capP.lang = langOf(cur); capP.dir = dirOf(capP.lang);
  capP.innerHTML = wordsHtml(tm().steps[step].words);
}
function paint() {
  const t = nowT(), st = tm().steps;
  let i = st.length - 1; while (i > 0 && t < st[i].t - .02) i--;
  setStep(i, playing);
  const spans = capP.children, w = st[i].words;
  for (let k = 0; k < spans.length; k++) spans[k].className = (w[k][3] ? 'fl ' : '') + (t >= w[k][2] ? 'said' : t >= w[k][1] ? 'now said' : '');
  const g = starts[cur] + t, p = g / TOTAL * 100;
  $('#track .fill').style.width = p + '%'; $('#track .knob').style.left = p + '%';
  track.setAttribute('aria-valuenow', Math.round(g));
  $('#time').textContent = `${fmt(g)} / ${fmt(TOTAL)}`;
}
const fmt = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

/* ----- transport ----- */
function setPlaying(v) {
  playing = v;
  $('#play').innerHTML = v ? ICON.pause : ICON.play; $('#play').setAttribute('aria-label', v ? 'Pause' : 'Play');
}
function play() {
  stage.querySelectorAll('.overlay').forEach(e => e.remove()); pill.classList.remove('show');
  if (nowT() >= tm().dur - .05) { if (cur < SCENES.length - 1) buildScene(cur + 1); else seekAll(0); paint(); }
  setPlaying(true); last = performance.now();
  startAudio();
}
/* AbortError only means a newer source replaced this one (scene or voice change) */
function startAudio() { if (tm().src) audio.play().catch(e => { if (e?.name !== 'AbortError') setPlaying(false); }); }
function pause() { setPlaying(false); audio.pause(); }
const toggle = () => (playing ? pause() : play());

function tick(t) {
  if (playing) {
    pos = tm().src ? audio.currentTime : pos + (t - last) / 1000 * rate;
    if (audio.ended && tm().src) pos = tm().dur;
    paint();
    if (pos >= tm().dur - .02) sceneEnd();
  }
  last = t; requestAnimationFrame(tick);
}
function sceneEnd() {
  const sc = SCENES[cur];
  pos = tm().dur; pause();
  store.done[sc.id] = 1; save(); $(`#side [data-n="${cur}"]`).classList.add('done');
  if (sc.quiz) showQuiz(sc);
  else if (sc.explore) showPill(sc.explore === true ? 'Your turn: try the controls' : sc.explore);
  else if (cur < SCENES.length - 1) { buildScene(cur + 1); play(); }
  else showPill('Lesson complete');
}
function goNextScene() { if (cur < SCENES.length - 1) { buildScene(cur + 1); paint(); play(); } else { stage.querySelector('.overlay')?.remove(); showPill('Lesson complete'); } }
function showPill(msg) {
  pill.innerHTML = `<span>${msg}</span><button>${cur < SCENES.length - 1 ? 'Continue →' : 'Start over'}</button>`;
  $('button', pill).onclick = () => (cur < SCENES.length - 1 ? goNextScene() : (seekAll(0), play()));
  pill.classList.add('show');
}
function seekScene(n, t = 0) {
  if (n !== cur) buildScene(n); else { stage.querySelector('.overlay')?.remove(); pill.classList.remove('show'); }
  seekClock(t); step = -1; paint();
  if (playing) startAudio();
}
function seekAll(g) {
  let n = starts.length - 1; while (n > 0 && g < starts[n]) n--;
  seekScene(n, g - starts[n]);
}
function stepBy(d) {
  const i = step + d;
  if (i < 0) { if (cur > 0) seekScene(cur - 1, timing[cur - 1].steps.at(-1).t); return; }
  if (i >= tm().steps.length) { if (cur < SCENES.length - 1) seekScene(cur + 1); return; }
  const wasStep = step;
  seekClock(tm().steps[i].t + .001);
  stage.querySelector('.overlay')?.remove(); pill.classList.remove('show');
  if (i === wasStep + 1) setStep(i, true); else step = -1;
  paint();
}

/* ----- voice ----- */
function marks() {
  track.querySelectorAll('.tick').forEach(t => t.remove());
  starts.forEach(s => { const t = h('div', { class: 'tick' }); t.style.left = s / TOTAL * 100 + '%'; track.append(t); });
  track.setAttribute('aria-valuemax', Math.round(TOTAL));
  const sub = stage.querySelector('.overlay.start .sub');
  if (sub) sub.textContent = blurb();
}
const blurb = () => `${SCENES.length} scenes · about ${Math.max(1, Math.round(TOTAL / 60))} min · space to pause, arrows to step`;
function voiceState() {
  const b = $('#voice');
  b.hidden = VOICES.length < 2; b.value = String(voice);
  [...b.options].forEach((o, i) => (o.disabled = !tracks[i][cur]));
}
/* same scene, same sentence (from its start), same playing state; the scene DOM is left alone */
function setVoice(v) {
  const ended = pos >= tm().dur - .05, i = step;
  voice = v; localStorage.setItem('tm-voice-' + LID, VOICES[v].id);
  retime(); loadClock();
  seekClock(ended ? tm().dur : tm().steps[i].t + .001);
  marks(); voiceState(); caption(); paint();
  if ($('#drawer').classList.contains('open')) fillDrawer();
  if (playing) { last = performance.now(); startAudio(); }
}

/* ----- quiz ----- */
function showQuiz(sc) {
  stage.querySelector('.overlay')?.remove();
  const list = [].concat(sc.quiz); let k = 0;
  const ov = h('div', { class: 'overlay' }); stage.append(ov);
  const render = () => {
    let q = list[k];
    const choice = Array.isArray(q.options);
    ov.innerHTML = `<div class="quiz" role="dialog" aria-label="Question">
      <div class="kicker">Check yourself · ${k + 1} of ${list.length}</div><h2>${q.q}</h2>
      ${q.html ? `<div class="visual">${q.html}</div>` : ''}
      ${choice ? `<div class="opts">${q.options.map((o, i) => `<button class="opt" style="animation-delay:${i * 70}ms"><b>${'ABCDEF'[i]}</b><span>${o}</span></button>`).join('')}</div>`
        : `<form class="fill"><input autocomplete="off" aria-label="Your answer" placeholder="Type your answer"><button class="btn primary">Check</button></form>`}
      <div class="slot"></div>
      <footer><button class="btn" data-a="again">Replay scene</button><button class="btn primary" data-a="go">Skip</button></footer></div>`;
    const card = $('.quiz', ov), vis = $('.visual', ov);
    if (vis) try { q.init?.(vis, kit); } catch (e) { console.error(e); }
    const done = (ok, at) => {
      $('.slot', ov).innerHTML = `<div class="why"><b class="${ok ? 'good' : 'bad'}">${ok ? 'Correct.' : 'Not quite.'}</b> ${q.why || ''}</div>`;
      $('[data-a=go]', ov).textContent = k < list.length - 1 ? 'Next question' : 'Continue →';
      if (ok) kit.confetti(at);
      store.quiz[sc.id + ':' + k] = ok ? 1 : 0; save();
      if (vis) try { q.reveal?.(vis, kit, ok); } catch (e) { console.error(e); }
      $('.slot', ov).scrollIntoView({ block: 'nearest', behavior: 'smooth' });   // show the answer, keep as much of the question as fits
    };
    if (choice) ov.querySelectorAll('.opt').forEach((b, i) => b.onclick = () => {
      const all = ov.querySelectorAll('.opt'); all.forEach(x => x.disabled = true);
      if (i !== q.answer) b.classList.add('wrong');
      all[q.answer].classList.add('right'); done(i === q.answer, b);
    });
    else $('form', ov).onsubmit = e => {
      e.preventDefault();
      const inp = $('input', ov), norm = s => String(s).toLowerCase().replace(/[\s,]/g, '');
      if (!inp.value.trim()) return;
      const ok = [].concat(q.answer).some(a => norm(a) === norm(inp.value));
      inp.className = ok ? 'right' : 'wrong';
      if (!ok) q = { ...q, why: `Answer: <b>${[].concat(q.answer)[0]}</b>. ${q.why || ''}` };
      done(ok, inp);
    };
    $('[data-a=again]', ov).onclick = () => { ov.remove(); seekScene(cur, 0); step = -1; paint(); play(); };
    $('[data-a=go]', ov).onclick = () => { if (k < list.length - 1) { k++; render(); } else goNextScene(); };
  };
  render();
}

/* ----- drawer ----- */
let drawerMode = null;
function fillDrawer() {
  const sc = SCENES[cur], body = $('#drawer .body'); body.innerHTML = '';
  if (drawerMode === 'src') {
    $('#dtitle').textContent = 'Source page';
    const doc = sc.doc || LID;
    (sc.pages || []).forEach(p => { const src = `assets/pages/${doc}-${String(p).padStart(2, '0')}.png`; body.append(h('figure', {}, `<a href="${src}" target="_blank"><img src="${src}" alt="Source page ${p}"></a><figcaption>${doc}, page ${p}</figcaption>`)); });
  } else {
    $('#dtitle').textContent = 'Transcript';
    const lang = langOf(cur);
    tm().steps.forEach((s, i) => { const b = h('button', { class: 'line' + (i === step ? ' cur' : ''), dir: dirOf(lang), lang }, wordsHtml(s.words)); b.onclick = () => seekScene(cur, tm().steps[i].t + .001); body.append(b); });
  }
}
function drawer(mode) {
  const d = $('#drawer');
  if (d.classList.contains('open') && drawerMode === mode || !mode) { d.classList.remove('open'); drawerMode = null; return; }
  drawerMode = mode; fillDrawer(); d.classList.add('open'); if (mode === 'src') pause();
}

/* ----- wire up ----- */
let chap = null;
SCENES.forEach((sc, n) => {
  if (sc.chapter !== chap) { chap = sc.chapter; $('#side').append(h('h3', {}, chap)); }
  const b = h('button', { 'data-n': n, class: store.done[sc.id] ? 'done' : '' }, `<i></i><span>${sc.title}</span>${sc.quiz ? '<span class="q">quiz</span>' : ''}`);
  b.onclick = () => { seekScene(n); if (innerWidth < 1500) app.classList.add('noside'); play(); };
  $('#side').append(b);
});
marks();
$('#play').onclick = toggle;
$('#voice').onchange = e => { setVoice(+e.target.value); e.target.blur(); };
$('#srcbtn').hidden = !SCENES.some(s => s.pages?.length);
$('#prev').onclick = () => stepBy(-1);
$('#next').onclick = () => stepBy(1);
$('#replay').onclick = () => { seekScene(cur, 0); play(); };
$('#menu').onclick = () => app.classList.toggle('noside');
if (innerWidth < 1500) app.classList.add("noside");
$('#speed').value = String(rate);
$('#speed').onchange = e => { rate = +e.target.value; audio.playbackRate = rate; store.rate = rate; save(); };
$('#ccbtn').classList.add('on');
$('#ccbtn').onclick = e => e.currentTarget.classList.toggle('on', !app.classList.toggle('nocap'));
$('#trbtn').onclick = () => drawer('tr');
$('#srcbtn').onclick = () => drawer('src');
$('#dclose').onclick = () => drawer(null);
/* touching a control inside the scene pauses narration, like editing code in Scrimba */
stage.addEventListener('pointerdown', e => { if (playing && e.target.closest('.scene button,.scene input,.scene select,.scene [data-touch]')) { pause(); showPill('Paused: experiment, then continue'); $('button', pill).textContent = 'Resume ▶'; $('button', pill).onclick = play; } });
const trackAt = e => Math.max(0, Math.min(1, (e.clientX - track.getBoundingClientRect().left) / track.clientWidth)) * TOTAL;
track.onpointerdown = e => { track.setPointerCapture(e.pointerId); seekAll(trackAt(e)); track.onpointermove = m => seekAll(trackAt(m)); };
track.onpointerup = () => (track.onpointermove = null);
track.addEventListener('pointermove', e => {
  const g = trackAt(e); let n = starts.length - 1; while (n > 0 && g < starts[n]) n--;
  const tip = $('#tip'); tip.style.display = 'block'; tip.textContent = `${SCENES[n].title} · ${fmt(g)}`;
  const half = tip.offsetWidth / 2; // keep the tip on screen at both ends
  tip.style.left = Math.max(half, Math.min(track.clientWidth - half, g / TOTAL * track.clientWidth)) + 'px';
});
track.addEventListener('pointerleave', () => ($('#tip').style.display = 'none'));
addEventListener('keydown', e => {
  if (e.target.closest('input,select,textarea') || e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.code === 'Space') { if (e.target.closest('button')) return; e.preventDefault(); toggle(); }
  else if (e.key === 'k') toggle();
  else if (e.key === 'ArrowRight') { e.shiftKey ? cur < SCENES.length - 1 && seekScene(cur + 1) : stepBy(1); }
  else if (e.key === 'ArrowLeft') { e.shiftKey ? seekScene(Math.max(0, cur - 1)) : stepBy(-1); }
  else if (e.key === 'Escape') drawer(null);
});

/* ----- boot ----- */
if (!SCENES.length) { stage.innerHTML = '<p style="padding:40px">No scenes loaded.</p>'; return; }
const want = SCENES.findIndex(s => s.id === location.hash.slice(1));
buildScene(Math.max(0, want)); paint();
if (want < 0) {
  const ov = h('div', { class: 'overlay start' }, `<div><div class="big-play">${ICON.play}</div><h2>${document.title}</h2><p class="sub">${blurb()}</p></div>`);
  ov.onclick = play; stage.append(ov);
}
requestAnimationFrame(tick);
window.__player = { SCENES, seekScene, setStep, showQuiz, get cur() { return cur; }, get step() { return step; }, timing };
})();

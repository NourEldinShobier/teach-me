# Narrated lessons

Scrimba-style lessons: slides that animate in time with a voice, captions that follow word by word, and controls the learner can touch at any moment (which pauses the narration). Static HTML, CSS and JS that open from `file://`. Audio is generated locally.

## Folder

```
<course>/
  index.html            lesson list            from templates/narrated/index.html
  <id>.html             one page per lesson    from templates/narrated/lesson.html
  content/<id>.js       the scenes (a long lesson may use several files, listed as script tags)
  lesson.json           voices
  narration/<voice>.json  translated sentences for every voice after the first
  engines/<name>.py     optional adapter for a model that is not built in
  assets/pages/<id>-NN.png  optional source page images
  engine/               player.js, style.css   copied by narrate.py if missing
  audio/                generated
```

A finished tiny example: `templates/examples/narrated-german-a1/`. It ships without audio: copy the folder out of the plugin, then narrate it.

## Commands

```bash
uv run --no-project <plugin>/scripts/narrated/setup.py                # once per computer
node <plugin>/scripts/narrated/extract.mjs <course>                   # validate (bun works too)
uv run --no-project <plugin>/scripts/narrated/narrate.py <course>     # generate audio
node <plugin>/scripts/narrated/render.mjs <course> <course>/.shots    # render check
uv run --no-project --with pillow <plugin>/scripts/narrated/pack.py <course>   # zip to share
```

`render.mjs` needs `playwright-core` in the folder you run it from (`npm i playwright-core` in a temp folder) and Google Chrome. It reports page errors, scenes without audio and content outside the stage, and saves one screenshot per scene.

## Order of work

1. Read every source page, including pages that are only an image.
2. Write the scenes.
3. Audit in a separate pass: every page covered (`data-pages="N"` on the lesson's `<body>` plus `pages` on scenes), every number recomputed, every source error shown as a correction.
4. Translate the narration. Only after the audit, or each fix is translated twice.
5. Generate audio.
6. Render every scene and look at it: clipping, overlap, empty visuals.

A source error gets a `<div class="note">` after you recompute it (labelled "Correction"). Material you add beyond the source gets `<div class="extra">`. Keep the spelling of names and terms the same across lessons.

## Scene contract (`content/*.js`)

Plain scripts: no modules, no DOM access at load time, no build.

```js
(window.SCENES = window.SCENES || []).push({
  id: 'fixed-equal',            // unique, kebab-case
  chapter: 'Partitioning',      // sidebar group
  title: 'Equal-size partitions',
  pages: [9, 10],               // source pages covered (drives "Source page"; optional `doc` renames the image prefix)
  html: `<h2>…</h2><div class="row grow">…</div>`,
  css: `#s-fixed-equal .thing{…}`,   // optional, always prefix with #s-<id>
  init(root, kit) {},           // optional: build DOM, wire sandbox controls
  draw(root, i, kit) {},        // optional: render the state for sentence i
  steps: ['Sentence 0.', 'Sentence 1.'],  // narration AND captions, one visual beat each
  explore: 'Your turn: …',      // optional: pause at scene end so the learner can play
  quiz: { q: '…?', options: ['a','b','c'], answer: 1, why: '…' }   // optional, object or array
});
```

### Steps

- One or two short sentences per step (under about 35 words). Every step changes something visible.
- The text is spoken and shown. Write it to be read aloud: "8 megabytes" not "8M", "2 to the power 32" not "2^32". No `->`, `=`, `×`, `%`: write the words. No HTML.
- `[xx:words]` marks words in another language, for example `'You say [de:Guten Morgen].'`. They are spoken by the voice under `say.xx` in `lesson.json` and highlighted in captions. Use it for every target-language word in a language lesson.

### draw and data attributes

- `draw(root, i, kit)` produces the complete state for step `i` from any previous state, because learners seek backwards and jump. Derive everything from `i`; never toggle or append blindly.
- `kit.live` is true when playback just advanced by one step: gate decorative effects with it. When false, show a timed sequence's final state at once.
- Without JS: `data-at="2"` visible from step 2, `data-until="4"` hidden after step 4 (they combine), `data-on="1 3-5 7-"` adds class `on` during those steps. Steps are 0-based.

### kit

- `kit.mem(el,{total,axis:'y'|'x'})` returns `set(blocks)` for proportional blocks (memory maps, timelines, budgets). Block: `{id,size,label,sub,cls}`; stable ids animate moves and resizes. cls: `os free used p1..p6 waste new on scan bad`. Give `el` an explicit size. `set.get(id)` returns the element.
- `kit.link(from,to,{id,fs:'r',ts:'l',color})`, `kit.unlink(id?)`: animated curved arrow.
- `kit.fly(from,to,label,{delay,color})`: a token travelling between two elements.
- `kit.count(el,n)`, `kit.confetti(el)`, `kit.pause()`, `kit.wait(ms,fn)` (cancelled on step change and speed aware: use it, not `setTimeout`).

### Quiz

Without `options` the learner types the answer (`answer: ['378']`). Optional `html` (animated visual, at most about 260px tall), `init(el,kit)`, `reveal(el,kit,ok)`.

## Building the UI

- The stage is a fixed 1280x720 canvas scaled to fit, padding 36/48, usable area 1184x648. Nothing may overflow. Minimum text 13px.
- Light, clean, one idea per scene, large type, generous space. Use the CSS variables in `style.css`; no dark surfaces.
- Classes: `h2 h3 .sub .row .col .grow .center .card(.on) .bullets .kw .mono .big .chip(.on) .good .bad .warn .note .extra table.t .cell(.on .hit .fault) .btn(.primary .on)`.
- The picture shows the mechanism: things move, fill, connect or change value as the voice says so. A wall of bullets is a failed scene.
- Give the learner something to try (a sandbox with buttons or sliders, `explore`) every few scenes, and quizzes with animated reveals.
- Put `lang="de"` (etc.) on target-language text in the slides.
- Captions, transcript, speed, voice switch and right-to-left text come with the player.

## Voices (`lesson.json`)

```json
{"voices": [
  {"id": "en", "label": "English", "lang": "en",
   "tts": {"engine": "kokoro", "voice": "af_heart"},
   "say": {"de": {"engine": "piper", "voice": "de_DE-thorsten-high"}}},
  {"id": "de", "label": "Deutsch", "lang": "de",
   "tts": {"engine": "piper", "voice": "de_DE-thorsten-high"}}
]}
```

Egyptian Arabic is one more entry, after `setup.py egyptian`: `{"id": "arz", "label": "مصري", "lang": "arz", "tts": {"engine": "voicetut", "voice": "Yasmin"}}`, with its sentences in `narration/arz.json`.

The first voice reads the `steps`. Every other voice reads `narration/<id>.json`: `{"sceneId": ["sentence", …]}` with the same number of sentences. Any number of voices. A scene without audio for the chosen voice plays the first voice; with no audio at all the player runs on estimated timings.

A voice and its `say` voices run in one environment, so they must use engines from the same one (Piper is installed in all of them).

## Models

| Need | Engine and voice | Environment | Licence | Notes |
|---|---|---|---|---|
| English | `kokoro`, `af_heart` (US) or `bf_emma` (UK) | base | Apache-2.0 | native word timestamps |
| Spanish, French, Hindi, Italian, Portuguese (Brazil) | `kokoro`: `ef_dora`, `ff_siwis`, `hf_alpha`, `if_sara`, `pf_dora` | base | Apache-2.0 | may need espeak-ng |
| Japanese, Mandarin | `kokoro`: `jf_alpha`, `zf_xiaoxiao` | base, `setup.py --ja` / `--zh` | Apache-2.0 | not tested here |
| German | `piper`, `de_DE-thorsten-high` | base | Piper GPL-3.0, voice CC0 | offline, CPU |
| Arabic (standard) and other languages in its list | `supertonic`, `F1` or `M1` | base | code MIT, weights OpenRAIL-M | ar bg cs da de el en es et fi fr hi hr hu id it ja ko lt lv nl pl pt ro ru sk sl sv tr uk vi; no Chinese. Set `lang` to the code |
| Egyptian Arabic | `voicetut`, `Yasmin` | egyptian | VoiceTut card says Apache-2.0, but the OmniVoice weights behind it are CC-BY-NC: **non-commercial only** | GPU recommended, several GB |
| Higher quality, voice cloning | `chatterbox` | chatterbox | MIT | not tested here; slow on CPU. Clone only voices you have permission for |

Voice lists: Kokoro `huggingface.co/hexgrad/Kokoro-82M` (VOICES.md), Piper `github.com/OHF-Voice/piper1-gpl` (docs/VOICES.md).

Piper is GPL-3.0. The plugin does not ship it; `setup.py` installs it on the user's machine.

### A language or dialect not in the table

1. Search the web for the best current local TTS for that language on the learner's OS (GPU or CPU). Read the model card.
2. Check the licence of the **weights**, not only the code. Tell the learner about non-commercial or other limits.
3. Write `engines/<name>.py` with `load(spec, lang)` returning `speak(text) -> (mono float32, sample_rate, words_or_None)`. Make a venv at `<TEACHME_TTS>/venv-<name>` with `uv`, installing `soundfile`, `numpy` and the model, and set `"tts": {"engine": "<name>", "venv": "<name>"}`.
4. Test one sentence, then record the choice, licence and date in the course's `NOTES.md`.

## Setup per OS

Needs [uv](https://docs.astral.sh/uv/) and Node or Bun. `setup.py` creates Python 3.12 environments in `~/TeachMe/tts` (change with `TEACHME_TTS`) and keeps model downloads there (an existing `HF_HOME` is respected). Nothing goes into the lesson or the plugin.

| | Windows | macOS |
|---|---|---|
| uv | `winget install astral-sh.uv` | `brew install uv` |
| optional tools | `winget install ffmpeg`, espeak-ng `.msi` from its GitHub releases | `brew install ffmpeg espeak-ng` |
| device | NVIDIA GPU (CUDA wheels chosen by `uv --torch-backend auto`), else CPU | Apple Silicon (MPS), else CPU |
| extra environments | `setup.py egyptian`, `setup.py chatterbox` | same |

`TEACHME_DEVICE=cpu|cuda|mps` overrides the device. macOS has not been tested yet, Apple Silicon or Intel.

## Word highlighting

Kokoro English reports word times. Other voices get times proportional to word length within each sentence (sentence sync stays exact). `setup.py --align` adds stable-ts forced alignment (included in the egyptian environment). About a third of Egyptian sentences still fall back to proportional timing. Alignment runs on the CPU on Macs because Whisper fails on MPS.

## Arabic lessons

Keep slides and quizzes in English, narrate in Egyptian colloquial (or standard Arabic if the learner asks) and leave technical terms in English inside the Arabic sentences, without `[en:]` marks. Offer both voices. Captions become right-to-left by themselves.

## Lessons learned

- A `.js` audio manifest instead of `fetch` is what makes `file://` work.
- Audio is cached by a hash of text and voice settings, so only changed scenes regenerate. After changing a custom engine's code, delete that voice's `audio/*/<voice>/cache.json`.
- Set UTF-8 for Python output on Windows (the scripts do).
- Audit before translating; translate before generating audio.
- `voicetut-tts` does not pull in its `omnivoice` backbone; `setup.py egyptian` installs both.
- Newer `transformers` downloads GPU kernels from the Hub and fails on Windows (`No module named 'triton'`). The scripts set `USE_HUB_KERNELS=NO`.
- Automated checks do not see ugly: look at the screenshots.

## Sharing

`pack.py` zips the course with mp3 re-encoded to 40 kbps mono (needs ffmpeg), quantized PNGs (needs Pillow), `start.bat`, `start.command` and a README. No models. Source page images and lecture text may be copyrighted, and some voices are non-commercial: check both before sharing.

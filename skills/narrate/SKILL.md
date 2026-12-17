---
name: narrate
description: Build narrated, animated, Scrimba-style lessons (audio-synced slides, word-highlighted captions, sandboxes, quizzes) from slides, a PDF, a course or a language goal, with voices generated locally. Use when the user asks for narration, audio, voice-over, a play-along or watch-and-try lesson, or Scrimba style. Not for a quick silent lesson (use learn).
argument-hint: "What to learn or source file, and narration language(s)"
---

# Teach Me: narrated lessons

`<plugin>` is the folder two levels above this skill's base directory. Read `<plugin>/references/narrated.md` before building: folder layout, scene contract, UI rules, voice models, setup.

## 1. Ask first

Unless the request already says both, ask in one message: **what are you going to learn** (topic or source, level, goal) and **in which narration language(s)**. Wait for the answer.

## 2. Pick the voices

Use the model table in `references/narrated.md`. A language or dialect that is not in it: search online for the best current local model for the learner's OS, check the weights' licence, tell the learner, and record the choice before building.

For a language course, the explanations are in the learner's language and every target-language word is marked `[de:…]` so a target-language voice speaks it. From B1, offer a target-language voice for the whole narration too.

## 3. Set up once

`uv run --no-project <plugin>/scripts/narrated/setup.py` (add `egyptian` or `chatterbox` only if a chosen voice needs it). Say that models download on first use and can take several GB.

## 4. Build

Folder: the current course workspace if it has `MISSION.md`, else `<home>/TeachMe/<slug>/` with an absolute `<home>`. Start from `<plugin>/templates/narrated/` and the example in `<plugin>/templates/examples/narrated-german-a1/`.

Follow this order: read every source page, write scenes, audit coverage and numbers, translate narration, generate audio, render every scene and look. A large source: build one lesson first, show it, then continue.

```bash
node <plugin>/scripts/narrated/extract.mjs <course>
uv run --no-project <plugin>/scripts/narrated/narrate.py <course>
node <plugin>/scripts/narrated/render.mjs <course> <course>/.shots
```

Sources, correctness and pedagogy follow `<plugin>/references/pedagogy.md` and, for languages, `<plugin>/references/language.md`. Paraphrase sources; never paste long passages.

## 5. Hand over

Open `index.html` in the default browser. Reply in a few lines: the path, what the lesson covers, the controls (space plays, arrows step, touch a control to pause and experiment), and any voice licence limit. To share it, run `scripts/narrated/pack.py`.

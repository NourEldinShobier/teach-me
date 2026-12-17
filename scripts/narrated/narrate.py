"""Narrates a lesson folder: audio/<lesson>/<voice>/<scene>.mp3 plus audio/<lesson>/manifest.js.

    uv run --no-project narrate.py <lesson-dir> [--voice id]

Validates first (extract.mjs), runs each voice in its engine's venv, and skips scenes whose text and
voice settings are unchanged (content hash). Sentences may hold [xx:words] spans: those are spoken by
the voice listed under "say"."xx" (or, if none, by the main voice).
"""
import argparse
import hashlib
import json
import pathlib
import re
import shutil
import subprocess
import sys

from common import PLUGIN, VENVS, model_env, venv_python

GAP, JOIN, ALIGNER = 0.35, 0.08, "large-v3-turbo"
MARK = re.compile(r"\[([a-z]{2,3}):([^\]]+)\]")


def segments(sentence, lang):
    """[(language, text, is_foreign)]. Leading punctuation sticks to the piece before."""
    out, pos = [], 0
    for m in [*MARK.finditer(sentence), None]:
        before = sentence[pos:m.start() if m else len(sentence)].strip()
        lead = re.match(r"[,.;:!?،؛؟)”]*", before).group() if out else ""
        if lead:
            out[-1][1] += lead
            before = before[len(lead):].strip()
        if before:
            out.append([lang, before, False])
        if m:
            out.append([m.group(1), m.group(2).strip(), True])
            pos = m.end()
    return [tuple(s) for s in out]


def proportional(text, dur):
    pieces = re.findall(r"\s*\S+\s*", text)
    total = sum(len(p.strip()) for p in pieces) or 1
    words, t = [], 0.0
    for p in pieces:
        d = dur * len(p.strip()) / total
        words.append([p, t, t + d])
        t += d
    return words


def map_timings(text, aligned, dur):
    """aligned: [(word, start, end)]. Timings on the input's words, or None if the aligner disagrees."""
    if "".join("".join(w for w, _, _ in aligned).split()) != "".join(text.split()):
        return None
    chars = [(s, e) for w, s, e in aligned for c in w if not c.isspace()]
    words, i, prev = [], 0, 0.0
    for p in re.findall(r"\s*\S+\s*", text):
        n = len("".join(p.split()))
        s, e = chars[i][0], chars[i + n - 1][1]
        if s < prev - 0.01 or e <= s or e > dur + 0.1:
            return None
        words.append([p, s, min(e, dur)])
        prev, i = s, i + n
    return words


_aligner = None


def align(audio, sr, text, lang):
    """Forced alignment when stable-ts is installed in this venv, otherwise proportional to word length."""
    global _aligner
    dur = len(audio) / sr
    try:
        import stable_whisper
        import torch
        import torchaudio
    except ImportError:
        return proportional(text, dur)
    try:
        if _aligner is None:  # Whisper fails on MPS, so Macs align on the CPU
            _aligner = stable_whisper.load_model(ALIGNER, device="cuda" if torch.cuda.is_available() else "cpu")
        a16 = torchaudio.functional.resample(torch.from_numpy(audio), sr, 16000).numpy()
        res = _aligner.align(a16, text, language="ar" if lang == "arz" else lang, verbose=None)
        words = map_timings(text, [(w.word, w.start, w.end) for w in res.all_words()], dur)
    except Exception as ex:
        print("  align error:", ex, flush=True)
        words = None
    if words is None:
        print("  proportional timings:", text, flush=True)
    return words or proportional(text, dur)


def speak_sentence(sentence, voice, speakers):
    """One sentence, possibly in two languages -> (audio, sample_rate, words)."""
    import numpy as np
    parts, words, t, sr = [], [], 0.0, None
    for lang, text, foreign in segments(sentence, voice["lang"]):
        audio, rate, timed = speakers(lang)(text)
        audio = np.asarray(audio, dtype=np.float32)
        sr = sr or rate
        if rate != sr:  # linear resampling is enough for speech at these rates
            n = round(len(audio) * sr / rate)
            audio = np.interp(np.linspace(0, len(audio) - 1, n), np.arange(len(audio)), audio).astype(np.float32)
        timed = timed or align(audio, sr, text, lang)
        if timed:
            timed[-1][0] = timed[-1][0].rstrip() + " "
        words += [[w, s + t, e + t, *([lang] if foreign else [])] for w, s, e in timed]
        parts += [audio, np.zeros(int(JOIN * sr), dtype=np.float32)]
        t += len(audio) / sr + JOIN
    parts.append(np.zeros(int(GAP * sr), dtype=np.float32))
    return np.concatenate(parts), sr, words


def cache_key(voice, sentences):
    return hashlib.sha1(json.dumps([voice.get("tts"), voice.get("say"), voice["lang"], GAP, JOIN, sentences]).encode()).hexdigest()


def read_cache(folder):
    f = folder / "cache.json"
    return json.loads(f.read_text(encoding="utf-8")) if f.exists() else {}


def write(path, content):
    tmp = path.with_name(path.name + ".tmp")
    tmp.write_text(content, encoding="utf-8")
    tmp.replace(path)


def narrate_voice(root, voice, lessons, lines):
    """Child process, inside the engine's venv."""
    loaded = {}

    def speakers(lang):
        spec = voice.get("say", {}).get(lang) if lang != voice["lang"] else None
        key = lang if spec else voice["lang"]
        if key not in loaded:
            import engines
            loaded[key] = engines.load(spec or voice["tts"], key, root)
        return loaded[key]

    for lid, scenes in lessons.items():
        out = root / "audio" / lid / voice["id"]
        out.mkdir(parents=True, exist_ok=True)
        cache = read_cache(out)
        for sc in scenes:
            sid, sentences = sc["id"], lines(sc)
            key, mp3 = cache_key(voice, sentences), out / f"{sid}.mp3"
            if cache.get(sid, {}).get("key") == key and mp3.exists():
                continue
            import numpy as np
            import soundfile as sf
            parts, steps, t, sr = [], [], 0.0, None
            for sentence in sentences:
                audio, sr, words = speak_sentence(sentence, voice, speakers)
                d = len(audio) / sr
                steps.append({"t": round(t, 3), "d": round(d, 3), "words": [[w, round(s + t, 3), round(e + t, 3), *x] for w, s, e, *x in words]})
                parts.append(audio)
                t += d
            sf.write(mp3, np.concatenate(parts), sr, format="MP3")
            cache[sid] = {"key": key, "entry": {"src": f"audio/{lid}/{voice['id']}/{sid}.mp3", "dur": round(t, 3), "steps": steps}}
            write(out / "cache.json", json.dumps(cache))
            print(lid, voice["id"], sid, f"{t:.1f}s", flush=True)
        for stale in out.glob("*.mp3"):
            if stale.stem not in {sc["id"] for sc in scenes}:
                stale.unlink()


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("lesson_dir")
    ap.add_argument("--voice", help="only this voice id")
    ap.add_argument("--child", action="store_true", help=argparse.SUPPRESS)
    args = ap.parse_args()
    root = pathlib.Path(args.lesson_dir).resolve()
    voices = json.loads((root / "lesson.json").read_text(encoding="utf-8"))["voices"]
    if args.voice and args.voice not in [v["id"] for v in voices]:
        sys.exit(f"error: no voice '{args.voice}' in lesson.json")
    for v in voices:
        if not re.fullmatch(r"[\w-]+", v["id"]):
            sys.exit(f"error: voice id '{v['id']}' must be letters, digits, - or _")
    js = shutil.which("node") or shutil.which("bun")
    if not js:
        sys.exit("error: node or bun is required")
    res = subprocess.run([js, str(pathlib.Path(__file__).with_name("extract.mjs")), str(root)], capture_output=True, encoding="utf-8")
    if res.returncode:
        sys.exit(res.stderr)
    script = json.loads(res.stdout)
    lessons, translations = script["lessons"], script["translations"]

    def lines_of(v):
        if v["id"] == voices[0]["id"]:
            return lambda sc: sc["steps"]
        return lambda sc: translations[v["id"]][sc["id"]]

    chosen = [v for v in voices if args.voice in (None, v["id"])]
    if args.child:
        for v in chosen:
            narrate_voice(root, v, lessons, lines_of(v))
        return

    engine_dir = root / "engine"
    engine_dir.mkdir(exist_ok=True)
    for name in ("player.js", "style.css"):
        if not (engine_dir / name).exists():  # keep a lesson's own edits
            shutil.copy(PLUGIN / "templates" / "narrated" / name, engine_dir / name)

    failed = []
    for v in chosen:
        venv = v["tts"].get("venv") or VENVS.get(v["tts"]["engine"])
        if not venv:
            sys.exit(f"error: voice '{v['id']}' uses a custom engine, set tts.venv")
        py = venv_python(venv)
        if not py.exists():
            sys.exit(f"error: {py} not found. Run: uv run --no-project setup.py {venv}")
        cmd = [str(py), str(pathlib.Path(__file__).resolve()), str(root), "--voice", v["id"], "--child"]
        if subprocess.run(cmd, env=model_env()).returncode:
            failed.append(v["id"])

    for lid, scenes in lessons.items():
        out = root / "audio" / lid
        manifest = []
        for v in voices:
            cache, lines = read_cache(out / v["id"]), lines_of(v)
            # only audio that matches today's text; anything else falls back in the player
            fresh = {sc["id"]: cache[sc["id"]]["entry"] for sc in scenes
                     if cache.get(sc["id"], {}).get("key") == cache_key(v, lines(sc))}
            manifest.append({"id": v["id"], "label": v["label"], "lang": v["lang"], "scenes": fresh})
            print(lid, v["id"], f"{len(fresh)}/{len(scenes)} scenes,", round(sum(s["dur"] for s in fresh.values()) / 60, 1), "min")
        out.mkdir(parents=True, exist_ok=True)
        write(out / "manifest.js", f"window.AUDIO=window.AUDIO||{{}};window.AUDIO[{json.dumps(lid)}]={json.dumps(manifest, ensure_ascii=False)};")
    if failed:
        sys.exit(f"error: voice(s) failed: {', '.join(failed)}")


if __name__ == "__main__":
    main()

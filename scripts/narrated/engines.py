"""TTS engines. Each is a function (spec, lang) -> speak(text) -> (mono float32, sample_rate, words or None).

words = [[piece, start, end], ...] whose pieces join back to the spoken text; None means "time it later".
A model that is not listed here: write <lesson>/engines/<name>.py or TEACHME_TTS/engines/<name>.py with
load(spec, lang) of the same shape, and set "venv" in the voice spec.
"""
import importlib.util
import os
import subprocess
import sys

from common import TTS_HOME


def device():
    if os.environ.get("TEACHME_DEVICE"):
        return os.environ["TEACHME_DEVICE"]
    import torch
    return "cuda" if torch.cuda.is_available() else "mps" if torch.backends.mps.is_available() else "cpu"


def kokoro(spec, lang):
    import numpy as np
    from kokoro import KPipeline
    voice = spec.get("voice", "af_heart")
    pipe = KPipeline(lang_code=voice[0], repo_id="hexgrad/Kokoro-82M", device=device())

    def speak(text):
        chunks, words, off = [], [], 0.0
        for r in pipe(text, voice=voice):
            audio = r.audio.cpu().numpy()
            for t in (r.tokens or []) if voice[0] in "ab" else []:  # timestamps are English only
                piece = t.text + (t.whitespace or "")
                if words and (t.start_ts is None or not any(c.isalnum() for c in t.text)):
                    words[-1][0] += piece
                    continue
                prev = words[-1][2] if words else off
                s = off + t.start_ts if t.start_ts is not None else prev
                words.append([piece, s, off + t.end_ts if t.end_ts is not None else s + 0.2])
            chunks.append(audio)
            off += len(audio) / 24000
        return np.concatenate(chunks), 24000, words or None

    return speak


def piper(spec, lang):
    import numpy as np
    from piper import PiperVoice
    name = spec.get("voice", "de_DE-thorsten-high")
    folder = TTS_HOME / "piper"
    model = folder / f"{name}.onnx"
    if not model.exists():
        folder.mkdir(parents=True, exist_ok=True)
        subprocess.run([sys.executable, "-m", "piper.download_voices", name, "--data-dir", str(folder)], check=True)
    voice = PiperVoice.load(str(model))

    def speak(text):
        chunks = list(voice.synthesize(text))
        return np.concatenate([c.audio_float_array for c in chunks]), chunks[0].sample_rate, None

    return speak


def supertonic(spec, lang):
    import numpy as np
    from supertonic import TTS
    tts = TTS(auto_download=True)
    style = tts.get_voice_style(voice_name=spec.get("voice", "F1"))

    def speak(text):
        wav, _ = tts.synthesize(text, voice_style=style, lang=lang)
        return np.asarray(wav, dtype=np.float32).reshape(-1), tts.sample_rate, None

    return speak


def voicetut(spec, lang):
    import numpy as np
    from voicetut_tts import VoiceTutTTS
    dev = device()
    tts = VoiceTutTTS.from_pretrained(device=dev, dtype="float32" if dev == "cpu" else "float16")

    def speak(text):
        audio = tts.synthesize(text, speaker=spec.get("voice", "Yasmin"))
        return np.asarray(audio, dtype=np.float32), tts.sampling_rate, None

    return speak


def chatterbox(spec, lang):
    from chatterbox.mtl_tts import ChatterboxMultilingualTTS
    model = ChatterboxMultilingualTTS.from_pretrained(device=device())
    ref = spec.get("ref")  # optional voice-cloning sample; only use a voice you have permission for

    def speak(text):
        wav = model.generate(text, language_id=lang, **({"audio_prompt_path": ref} if ref else {}))
        return wav.squeeze().cpu().numpy(), model.sr, None

    return speak


BUILTIN = {"kokoro": kokoro, "piper": piper, "supertonic": supertonic, "voicetut": voicetut, "chatterbox": chatterbox}


def load(spec, lang, lesson_dir):
    name = spec["engine"]
    if name in BUILTIN:
        return BUILTIN[name](spec, lang)
    for folder in (lesson_dir / "engines", TTS_HOME / "engines"):
        path = folder / f"{name}.py"
        if path.is_file():
            found = importlib.util.spec_from_file_location(name, path)
            mod = importlib.util.module_from_spec(found)
            found.loader.exec_module(mod)
            return mod.load(spec, lang)
    sys.exit(f"error: unknown engine '{name}' (no engines/{name}.py in the lesson or in {TTS_HOME})")

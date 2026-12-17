"""Shared paths for the narrated-lesson scripts. Models and venvs live outside the repo and the lesson."""
import os
import pathlib

PLUGIN = pathlib.Path(__file__).resolve().parents[2]
TTS_HOME = pathlib.Path(os.environ.get("TEACHME_TTS") or pathlib.Path.home() / "TeachMe" / "tts").expanduser().resolve()
# engine name -> venv it runs in
VENVS = {"kokoro": "base", "piper": "base", "supertonic": "base", "voicetut": "egyptian", "chatterbox": "chatterbox"}


def venv_python(name):
    return TTS_HOME / f"venv-{name}" / ("Scripts/python.exe" if os.name == "nt" else "bin/python")


def model_env():
    """Environment for setup and generation: caches under TTS_HOME unless the user already set them."""
    env = dict(os.environ)
    env.setdefault("HF_HOME", str(TTS_HOME / "hf"))
    env.setdefault("HF_HUB_DISABLE_IMPLICIT_TOKEN", "1")  # all default repos are public
    env.setdefault("SUPERTONIC_CACHE_DIR", str(TTS_HOME / "supertonic3"))
    env.setdefault("PYTORCH_ENABLE_MPS_FALLBACK", "1")
    env.setdefault("USE_HUB_KERNELS", "NO")  # transformers would download and run GPU kernel code; breaks on Windows
    env["PYTHONUTF8"] = "1"
    return env

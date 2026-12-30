"""Creates the text-to-speech environments under TEACHME_TTS (default ~/TeachMe/tts). Windows and macOS.

    uv run --no-project setup.py                 base: Kokoro, Piper, Supertonic
    uv run --no-project setup.py egyptian        VoiceTut Egyptian Arabic (several GB, non-commercial weights)
    uv run --no-project setup.py chatterbox      Chatterbox Multilingual
    add --align for stable-ts word alignment, --ja / --zh for Japanese or Mandarin Kokoro voices
"""
import argparse
import shutil
import subprocess
import sys

from common import TTS_HOME, model_env, venv_python

PACKAGES = {
    "base": ["kokoro>=0.9.4", "piper-tts", "supertonic"],
    "egyptian": ["voicetut-tts", "omnivoice", "stable-ts", "piper-tts"],
    "chatterbox": ["chatterbox-tts", "piper-tts"],
}


def install(cmd, env, tries=3):
    """The downloads are large (PyTorch is up to 2 GB), so retry. uv keeps finished packages in its cache."""
    for n in range(1, tries + 1):
        if subprocess.run(cmd, env=env).returncode == 0:
            return
        if n < tries:
            print(f"install failed, trying again ({n + 1} of {tries})", flush=True)
    sys.exit("The install failed. The real error is above. If it is a download error, check your connection and run the same command again. Finished downloads are kept.")


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("env", nargs="*", help=f"any of: {', '.join(PACKAGES)} (default: base)")
    ap.add_argument("--align", action="store_true")
    ap.add_argument("--ja", action="store_true")
    ap.add_argument("--zh", action="store_true")
    args = ap.parse_args()
    if unknown := set(args.env) - set(PACKAGES):
        ap.error(f"unknown environment: {', '.join(unknown)}")
    uv = shutil.which("uv")
    if not uv:
        sys.exit("uv is required: https://docs.astral.sh/uv/getting-started/installation/")
    TTS_HOME.mkdir(parents=True, exist_ok=True)
    env = model_env()
    env.setdefault("UV_HTTP_TIMEOUT", "300")  # uv's 30 s default is short for slow connections
    for name in args.env or ["base"]:
        py = venv_python(name)
        if not py.exists():
            subprocess.run([uv, "venv", "--python", "3.12", str(TTS_HOME / f"venv-{name}")], check=True, env=env)
        # pip: Kokoro downloads its spaCy model with it
        pkgs = [*PACKAGES[name], "soundfile", "pip"]
        if args.align:
            pkgs.append("stable-ts")
        if name == "base":
            pkgs += [f"misaki[{x}]" for x in ("ja", "zh") if getattr(args, x)]
        # --torch-backend auto picks CUDA wheels for an NVIDIA GPU, and the normal wheels (MPS) on macOS
        install([uv, "pip", "install", "--python", str(py), "--torch-backend", "auto", *pkgs], env)
        check = "import torch; print('torch', torch.__version__, 'cuda' if torch.cuda.is_available() else 'mps' if torch.backends.mps.is_available() else 'cpu')"
        subprocess.run([str(py), "-c", check], env=env)
        print(f"ready: {TTS_HOME / f'venv-{name}'}")
    for tool, hint in (("ffmpeg", "share zips and alignment"), ("espeak-ng", "some non-English Kokoro voices")):
        if not shutil.which(tool):
            how = "brew install" if sys.platform == "darwin" else "winget install"
            print(f"note: {tool} not found (only needed for {hint}): {how} {tool}")


if __name__ == "__main__":
    main()

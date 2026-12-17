"""Zips a lesson folder for sharing: mp3 at 40 kbps mono (ffmpeg), quantized PNGs (if Pillow), no models.

    uv run --no-project --with pillow pack.py <lesson-dir> [out.zip]
"""
import json
import pathlib
import shutil
import subprocess
import sys
import tempfile
import zipfile

KEEP = {".html", ".js", ".css", ".mp3", ".png", ".jpg", ".jpeg", ".svg", ".webp", ".gif"}
README = "Open index.html (or run start.bat on Windows, start.command on macOS). Everything works offline.\n"


def main():
    root = pathlib.Path(sys.argv[1]).resolve()
    out = pathlib.Path(sys.argv[2]).resolve() if len(sys.argv) > 2 else root.parent / f"{root.name}.zip"
    ffmpeg = shutil.which("ffmpeg")
    if not ffmpeg:
        print("note: ffmpeg not found, audio is packed at full size")
    try:
        from PIL import Image
    except ImportError:
        Image = None
    readme = README
    config = json.loads((root / "lesson.json").read_text(encoding="utf-8"))
    if any("voicetut" in json.dumps(v) for v in config["voices"]):
        readme += "The Egyptian Arabic audio comes from CC-BY-NC weights: non-commercial use only.\n"
    with tempfile.TemporaryDirectory() as tmp, zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED) as z:
        small = pathlib.Path(tmp) / "a.mp3"
        for f in sorted(root.rglob("*")):
            rel = f.relative_to(root)
            # only what the pages load: no config, narration sources, adapters, caches or voice samples
            if (not f.is_file() or f.suffix.lower() not in KEEP or any(p.startswith(".") for p in rel.parts)
                    or rel.parts[0] in ("engines", "sources", "narration")):
                continue
            name = f"{root.name}/{rel.as_posix()}"
            if f.suffix == ".mp3" and ffmpeg:
                subprocess.run([ffmpeg, "-y", "-loglevel", "error", "-i", str(f), "-ac", "1", "-b:a", "40k", str(small)], check=True)
                z.write(small, name)
            elif f.suffix == ".png" and Image:
                with Image.open(f) as img, z.open(name, "w") as dst:
                    img.convert("RGB").quantize(128).save(dst, "PNG", optimize=True)
            else:
                z.write(f, name)
        z.writestr(f"{root.name}/start.bat", '@echo off\r\nstart "" "%~dp0index.html"\r\n')
        info = zipfile.ZipInfo(f"{root.name}/start.command")
        info.create_system, info.external_attr = 3, 0o100755 << 16  # executable on macOS
        z.writestr(info, '#!/bin/sh\nopen "$(dirname "$0")/index.html"\n')
        z.writestr(f"{root.name}/README.txt", readme)
    print(out, f"{out.stat().st_size / 1e6:.1f} MB")


if __name__ == "__main__":
    main()

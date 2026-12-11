#!/usr/bin/env python3
"""Generate PWA icon PNGs from art/pwa-icon-source.svg (single source of truth).

Outputs (public/icons/):
  icon-192.png            purpose "any"      rounded tile, transparent corners
  icon-512.png            purpose "any"
  icon-maskable-512.png   purpose "maskable" full-bleed square, glyph inside the 80% safe zone
  apple-touch-icon-180.png  opaque full-bleed (iOS applies its own mask)

Requires rsvg-convert (apt install librsvg2-bin) for SVG rasterisation. Usage: python3 scripts/generate_pwa_icons.py
"""
import re
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "art" / "pwa-icon-source.svg"
OUT = ROOT / "public" / "icons"


def render(svg_text: str, size: int, dest: Path) -> None:
    with tempfile.TemporaryDirectory() as td:
        tmp = Path(td) / "i.svg"
        tmp.write_text(svg_text, encoding="utf-8")
        subprocess.check_call(["rsvg-convert", "-w", str(size), "-h", str(size), "-o", str(dest), str(tmp)])


def main() -> int:
    if not shutil.which("rsvg-convert"):
        print("ImageMagick `rsvg-convert` not found (apt install librsvg2-bin)", file=sys.stderr)
        return 1
    svg = SRC.read_text(encoding="utf-8")
    full_bleed = re.sub(r'(<rect width="512" height="512") rx="\d+"', r"\1", svg, count=1)
    assert full_bleed != svg, "could not derive full-bleed variant (rect/rx pattern changed)"
    OUT.mkdir(parents=True, exist_ok=True)
    render(svg, 192, OUT / "icon-192.png")
    render(svg, 512, OUT / "icon-512.png")
    render(full_bleed, 512, OUT / "icon-maskable-512.png")
    render(full_bleed, 180, OUT / "apple-touch-icon-180.png")
    print("wrote", ", ".join(sorted(p.name for p in OUT.glob("*.png"))))
    return 0


if __name__ == "__main__":
    sys.exit(main())

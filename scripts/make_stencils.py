"""Turn portfolio photos into stencil linework: public/stencils/<name>.webp

    pip install pillow numpy && python3 scripts/make_stencils.py

Same difference-of-Gaussians recipe as src/lib/stencil.ts, plus a hand-drawn
outline per photo so only the tattoo is traced, not the room behind it.
Outlines are fractions of the image size.
"""
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageOps

ROOT = Path(__file__).resolve().parent.parent / "public"
INK = (69, 39, 160)
WIDTH = 900

OUTLINES = {
    "8FinalVersion": [(.40,.10),(.55,.10),(.62,.2),(.68,.3),(.66,.45),(.60,.62),(.52,.78),(.36,.93),(.18,.90),(.16,.78),(.2,.62),(.3,.5),(.33,.3)],
    "9FinalVersion": [(.36,.09),(.62,.09),(.68,.25),(.69,.45),(.62,.7),(.58,.92),(.41,.92),(.37,.6),(.35,.35)],
    "MiguelTat1": [(.33,.15),(.58,.14),(.6,.35),(.57,.6),(.52,.83),(.33,.83),(.33,.6),(.31,.4)],
    "MiguelTat2": [(.28,.17),(.42,.11),(.55,.11),(.66,.2),(.7,.35),(.69,.5),(.63,.7),(.57,.86),(.32,.88),(.33,.65),(.3,.45),(.25,.3)],
    "MiguelTat3": [(.42,.12),(.68,.12),(.71,.25),(.70,.6),(.68,.9),(.5,.9),(.47,.7),(.41,.5),(.41,.25)],
    "MiguelTat4": [(.1,.33),(.3,.3),(.5,.31),(.7,.27),(.86,.3),(.96,.45),(.92,.6),(.82,.69),(.65,.7),(.5,.72),(.28,.75),(.15,.62),(.09,.48)],
    "MiguelTat5": [(.08,.3),(.2,.24),(.4,.28),(.5,.28),(.7,.23),(.97,.28),(.99,.5),(.9,.68),(.7,.74),(.5,.63),(.35,.66),(.2,.68),(.08,.5)],
    "MiguelTat6": [(.35,.13),(.5,.1),(.655,.1),(.67,.25),(.69,.4),(.68,.55),(.63,.7),(.58,.9),(.42,.96),(.33,.9),(.33,.6),(.32,.4),(.34,.25)],
    "MiguelTat7": [(.1,.22),(.3,.25),(.5,.28),(.65,.38),(.725,.52),(.745,.7),(.735,.8),(.65,.97),(.55,.9),(.56,.76),(.44,.78),(.4,.62),(.24,.55),(.1,.45)],
}


def stencil(path: Path, outline) -> Image.Image:
    im = ImageOps.exif_transpose(Image.open(path)).convert("L")
    grey = ImageOps.autocontrast(im, cutoff=1).filter(ImageFilter.MedianFilter(3))
    sigma = im.width / 520
    near = np.asarray(grey.filter(ImageFilter.GaussianBlur(sigma)), float) / 255
    far = np.asarray(grey.filter(ImageFilter.GaussianBlur(sigma * 1.6)), float) / 255
    lines = np.clip((far - near - 0.010) * 60, 0, 1)

    mask = Image.new("L", im.size, 0)
    ImageDraw.Draw(mask).polygon([(x * im.width, y * im.height) for x, y in outline], fill=255)
    mask = mask.filter(ImageFilter.GaussianBlur(im.width / 110))
    alpha = Image.fromarray((lines * np.asarray(mask, float)).astype("uint8"))

    out = Image.new("RGBA", im.size, INK + (0,))
    out.putalpha(alpha)
    out.thumbnail((WIDTH, WIDTH * 2), Image.LANCZOS)
    return out


for name, outline in OUTLINES.items():
    dest = ROOT / "stencils" / f"{name}.webp"
    dest.parent.mkdir(exist_ok=True)
    stencil(ROOT / "portfolio" / f"{name}.JPEG", outline).save(dest, quality=70, method=6)
    print(dest.name, dest.stat().st_size // 1024, "KB")

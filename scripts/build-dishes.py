"""Grade the studio plate masters and export responsive WebP sizes.

    python3 -m venv .venv && .venv/bin/pip install pillow numpy
    .venv/bin/python scripts/build-dishes.py [slug ...]

Masters live in assets-src/dishes (1024 px, transparent rim). Several of them are photographs set
into the bowl of a plate, and their original light backdrops gave the montage away. For those, the
subject is kept inside a feathered outline and everything around it falls away to the plate's own
darkness, so every dish shares one low-key studio light.

Output names carry a version, because /dishes/* is served as immutable. Bump VERSION (and
DISH_IMAGE_VERSION in src/data/dishImages.ts) whenever pixels change.
"""
import sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
SRC, OUT = ROOT / "assets-src/dishes", ROOT / "public/dishes"
VERSION = "v2"
SIZES = {1024: 84, 640: 82, 160: 80}
S = 1024
YY, XX = np.mgrid[0:S, 0:S].astype(np.float32)


def smooth(e0, e1, x):
    t = np.clip((x - e0) / (e1 - e0), 0, 1)
    return t * t * (3 - 2 * t)


def outline(points, feather):
    """Soft matte from a hand-drawn outline."""
    m = Image.new("L", (S, S), 0)
    ImageDraw.Draw(m).polygon(points, fill=255)
    return np.asarray(m.filter(ImageFilter.GaussianBlur(feather)), np.float32) / 255


def radial(cx, cy, r0, r1):
    return 1 - smooth(r0, r1, np.hypot(XX - cx, YY - cy))


def bowl(radius):
    """1 inside the photographed well of the plate, 0 on the rim."""
    return radial(511.5, 511.5, radius - 6, radius + 2)


def relight(rgb, keep, well, floor=0.05):
    """Keep the subject, drop the backdrop to near black, leave the rim alone."""
    k = floor + (1 - floor) * keep
    return rgb * (1 - well + well * k)[..., None]


def saturate(rgb, amount):
    luma = (rgb @ np.array([0.2126, 0.7152, 0.0722], np.float32))[..., None]
    return luma + (rgb - luma) * amount


def barolo(rgb):
    """The master shows an empty glass. Pour the wine."""
    ys = [300, 384, 450, 512, 560, 600, 630, 648, 658]
    left = np.interp(YY, ys, [205, 200, 199, 211, 232, 257, 288, 318, 350])
    right = np.interp(YY, ys, [484, 499, 505, 499, 482, 455, 424, 392, 354])
    cx, half = (left + right) / 2, (right - left) / 2
    u = (XX - cx) / np.maximum(half, 1)
    level, ry = 418, 15
    dip = level + ry * np.sqrt(np.clip(1 - u * u, 0, 1))
    body = (1 - smooth(0.965, 1.005, np.abs(u))) * smooth(-1.5, 1.5, YY - dip) * (1 - smooth(646, 658, YY))
    top = 1 - smooth(0.94, 1.0, np.hypot((XX - 352) / 151, (YY - level) / ry))

    depth = np.sqrt(np.clip(1 - u * u, 0, 1))
    glow = np.exp(-(((XX - 430) / 95) ** 2 + ((YY - 575) / 75) ** 2))
    glow += 0.55 * np.exp(-(((XX - 262) / 50) ** 2 + ((YY - 560) / 85) ** 2))
    deep, ruby = np.array([9, 1, 2], np.float32), np.array([74, 5, 9], np.float32)
    t = np.clip(0.9 * (1 - depth) ** 1.5 + 0.5 * glow + 0.02, 0, 1)[..., None]
    wine = deep * (1 - t) + ruby * t
    brick = np.array([120, 34, 18], np.float32)
    rim = (np.exp(-(((YY - dip) / 3.2) ** 2)) * (0.35 + 0.65 * np.abs(u)))[..., None]
    wine = wine + brick * rim * 0.38

    surface = np.array([20, 2, 4], np.float32) + np.array([58, 12, 10], np.float32) * (
        smooth(-0.2, 1.1, (XX - 352) / 151)[..., None]
    )
    edge = np.exp(-(((np.hypot((XX - 352) / 151, (YY - level) / ry) - 0.95) / 0.05) ** 2))[..., None]
    surface = surface + brick * edge * 0.3

    fill = rgb * (1 - body[..., None]) + wine * body[..., None]
    fill = fill * (1 - top[..., None]) + surface * top[..., None]
    inside = np.maximum(body, top)[..., None]
    # The glass itself still catches the light in front of the wine.
    return np.where(inside > 0, 255 - (255 - fill) * (255 - rgb * inside * 0.9) / 255, fill)


def grade(slug, rgb):
    if slug == "bevande-barolo":
        # Quiet the two bottle edges so the glass is the subject.
        side = smooth(516, 560, XX) * bowl(345)
        rgb = rgb * (1 - 0.45 * side)[..., None]
        return barolo(rgb)
    if slug == "bevande-espresso":
        glass = [(262, 205), (300, 178), (560, 170), (700, 200), (745, 262), (660, 306), (622, 330), (606, 400),
                 (598, 452), (572, 505), (522, 560), (486, 590), (474, 640), (474, 850), (424, 850), (426, 640),
                 (414, 590), (376, 560), (330, 505), (302, 440), (292, 380), (276, 320), (232, 270)]
        keep = outline(glass, 7)
        halo = 0.30 * radial(520, 560, 40, 330)
        out = relight(rgb, np.maximum(keep, halo), bowl(343), 0.03)
        return out * (1 + 0.28 * keep * radial(450, 400, 120, 360))[..., None]
    if slug == "dolci-pannacotta":
        subject = [(318, 292), (384, 212), (520, 196), (700, 236), (772, 330), (772, 440), (742, 560), (690, 640),
                   (610, 676), (540, 676), (470, 660), (456, 720), (380, 772), (318, 742), (272, 690), (262, 632),
                   (240, 590), (248, 548), (300, 534), (344, 520), (330, 420)]
        keep = np.maximum(outline(subject, 9), 0.75 * outline([(722, 600), (800, 585), (800, 700), (735, 712)], 8))
        out = relight(rgb, keep, bowl(316), 0.05)
        return saturate(out, 1.06)
    if slug == "antipasti-tartare":
        subject = [(352, 440), (372, 375), (440, 312), (500, 318), (520, 268), (600, 262), (700, 262), (800, 330),
                   (845, 480), (830, 640), (740, 770), (600, 812), (420, 800), (350, 700), (318, 590), (330, 520)]
        return saturate(relight(rgb, outline(subject, 12), bowl(324), 0.06), 1.05)
    if slug == "secondi-ossobuco":
        subject = [(180, 420), (250, 290), (330, 250), (440, 268), (560, 330), (650, 372), (760, 450), (860, 520),
                   (840, 640), (760, 760), (640, 830), (520, 780), (440, 770), (380, 690), (310, 620), (220, 560)]
        keep = np.maximum(outline(subject, 16), 0.35 * outline([(180, 540), (355, 640), (330, 740), (210, 700)], 18))
        return relight(rgb, keep, bowl(338), 0.06)
    if slug == "dolci-cannoli":
        # Pull the neon pistachio back to a real one and let the board recede.
        yellow = smooth(30, 110, np.minimum(rgb[..., 0], rgb[..., 1]) - rgb[..., 2]) * smooth(400, 560, YY)
        yellow *= 1 - smooth(440, 520, XX)
        green = np.stack([rgb[..., 0] * 0.62, rgb[..., 1] * 0.74, rgb[..., 2] * 1.0 + 26], -1)
        rgb = rgb * (1 - yellow[..., None]) + green * yellow[..., None]
        board = outline([(180, 420), (360, 425), (500, 520), (620, 560), (740, 600), (860, 640), (780, 800),
                         (560, 860), (440, 760), (470, 680), (440, 590), (340, 560), (310, 500), (180, 500)], 16)
        return relight(rgb, 1 - 0.62 * board, bowl(334), 0.05)
    if slug == "secondi-agnello":
        well = bowl(338)
        return rgb * (1 - well + well * 1.22)[..., None]
    if slug == "secondi-branzino":
        return relight(rgb, radial(505, 460, 190, 380), bowl(330), 0.12)
    if slug == "pizza-crudo":
        return relight(rgb, radial(480, 500, 230, 400), bowl(352), 0.16)
    if slug == "bevande-negroni":
        # Warm the teal glass towards the rest of the menu.
        well = bowl(340)
        teal = smooth(4, 40, rgb[..., 2] - rgb[..., 0]) * well
        cool = np.stack([rgb[..., 0] * 1.12, rgb[..., 1] * 0.82, rgb[..., 2] * 0.74], -1)
        return rgb * (1 - teal[..., None]) + cool * teal[..., None]
    return rgb


def build(path):
    slug = path.stem
    im = np.asarray(Image.open(path).convert("RGBA"), np.float32)
    rgb = np.clip(grade(slug, im[..., :3].copy()), 0, 255)
    out = Image.fromarray(np.dstack([rgb, im[..., 3]]).round().astype(np.uint8), "RGBA")
    total = 0
    for size, quality in SIZES.items():
        target = OUT / f"{slug}-{size}.{VERSION}.webp"
        frame = out if size == S else out.resize((size, size), Image.LANCZOS)
        frame.save(target, "WEBP", quality=quality, alpha_quality=88, method=6)
        total += target.stat().st_size
    return slug, total


if __name__ == "__main__":
    OUT.mkdir(parents=True, exist_ok=True)
    wanted = set(sys.argv[1:])
    files = [p for p in sorted(SRC.glob("*.webp")) if not wanted or p.stem in wanted]
    with ThreadPoolExecutor(6) as pool:
        for slug, total in pool.map(build, files):
            print(f"{slug:24s}{total / 1024:7.0f} KB")

"""Ornaments of the medieval designs (docs/dizajny.md) – small SVGs their stylesheets put on titles, cards and edges:

  divider  under a title          frame    9-slice border of a card (slice 40)
  mark     a single charge (mask) icon     behind the icons of the cards
  edge     the upper edge of the footer (a tile; not in throne)

Few lines and no pattern under the text (Gether 22. 12. 2026: "jednoduché a nedistractovať").

Written to frontend/public/img/designs/<id>/ornament/. Run in the artgen image from the repo root:
docker run --rm -v "$PWD:/work" -w /work --entrypoint python kd1035-artgen tools/background/ornaments.py
"""

import math
import random
from pathlib import Path

from generate import f, merlons
from medieval import crown_mark, gothic

OUT = Path(__file__).resolve().parents[2] / 'frontend' / 'public' / 'img' / 'designs'


def doc(w, h, body, defs=''):
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}" width="{w}" height="{h}">{f"<defs>{defs}</defs>" if defs else ""}{body}</svg>'


def fill(d, color, extra=''):
    return f'<path d="{d}" fill="{color}"{extra}/>'


def stroke(d, color, width=1.5, extra=''):
    return f'<path d="{d}" fill="none" stroke="{color}" stroke-width="{width}" stroke-linecap="round" stroke-linejoin="round"{extra}/>'


def fade(gid, color):
    return f'<linearGradient id="{gid}" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="360" y2="0"><stop offset="0" stop-color="{color}" stop-opacity="0"/><stop offset=".34" stop-color="{color}"/><stop offset=".66" stop-color="{color}"/><stop offset="1" stop-color="{color}" stop-opacity="0"/></linearGradient>'


def corners(body, size=120):
    """the drawing of the upper left corner in all four"""
    c = size / 2
    return ''.join(f'<g transform="translate({c} {c}) scale({sx} {sy}) translate({-c} {-c})">{body}</g>' for sx, sy in ((1, 1), (-1, 1), (1, -1), (-1, -1)))


def leaf(x, y, length, angle, wide=0.42):
    """a pointed leaf from its stalk"""
    a = math.radians(angle)
    tx, ty = x + math.cos(a) * length, y + math.sin(a) * length
    nx, ny = -math.sin(a) * length * wide, math.cos(a) * length * wide
    mx, my = x + math.cos(a) * length * 0.45, y + math.sin(a) * length * 0.45
    return f'M{f(x)},{f(y)} Q{f(mx + nx)},{f(my + ny)} {f(tx)},{f(ty)} Q{f(mx - nx)},{f(my - ny)} {f(x)},{f(y)} Z '


def crescent(x, y, r):
    return f'M{f(x + r * 0.35)},{f(y - r * 0.94)} A{f(r)},{f(r)} 0 1 0 {f(x + r * 0.94)},{f(y + r * 0.35)} A{f(r * 0.78)},{f(r * 0.78)} 0 1 1 {f(x + r * 0.35)},{f(y - r * 0.94)} Z '


def star(x, y, r, waist=0.16):
    return ''.join(('M' if i == 0 else 'L') + f'{f(x + math.sin(math.pi * i / 4) * (r if i % 2 == 0 else r * waist * 1.6))},{f(y - math.cos(math.pi * i / 4) * (r if i % 2 == 0 else r * waist * 1.6))} ' for i in range(8)) + 'Z '


def throne():
    gold, dim = '#d9a75f', '#7a4a3a'
    divider = stroke('M20,20 H164 M196,20 H340', 'url(#l)', 1.2) + fill(crown_mark(180, 29, 0.8), gold)
    frame = corners(stroke('M60,1 H1 V60', dim, 1.4))
    icon = fill(gothic(6, 78, 52, 76, 0.66), '#2c151b') + stroke(gothic(6, 78, 52, 76, 0.66), gold, 1.4, ' stroke-opacity="0.75"')
    return {'divider': doc(360, 40, divider, fade('l', gold)), 'frame': doc(120, 120, frame), 'mark': doc(48, 48, fill(crown_mark(24, 38, 1.5), '#fff')), 'icon': doc(64, 80, icon)}


def moonlit():
    silver, dim = '#cfcaf5', '#6f68a8'
    curl = lambda x, k: f'M{x},20 C{x + k * 14},8 {x + k * 34},8 {x + k * 34},20 C{x + k * 34},28 {x + k * 22},28 {x + k * 22},20 C{x + k * 22},16 {x + k * 28},16 {x + k * 28},20 '  # noqa: E731
    divider = stroke('M0,20 H118 M242,20 H360', 'url(#l)', 1.2) + stroke(curl(154, -1) + curl(206, 1), silver, 1.5)
    divider += fill(crescent(180, 20, 11), silver) + fill(star(184, 17, 4.4), '#fff') + fill(star(112, 20, 5) + star(248, 20, 5), silver)
    swirl = 'M60,1.5 H22 C8,1.5 1.5,8 1.5,22 V60'
    frame = corners(stroke(swirl, dim, 1.6) + fill(star(22, 22, 4), silver, ' fill-opacity="0.8"'))
    icon = '<circle cx="40" cy="40" r="38" fill="url(#g)"/><circle cx="40" cy="40" r="30" fill="#2b2558" stroke="#cfcaf5" stroke-opacity="0.6" stroke-width="1.4"/>' + fill(crescent(40, 40, 30), '#cfcaf5', ' fill-opacity="0.32"')
    icon += fill(star(66, 16, 5) + star(12, 58, 3.6) + star(20, 14, 2.8), '#f4efff')
    edge = fill(f'M0,24 V12 H144 V24 Z {merlons(0, 12, 144, 14, 10, 12)}', '#181530')
    glow = '<radialGradient id="g"><stop offset="0.6" stop-color="#8f83d8" stop-opacity="0.5"/><stop offset="1" stop-color="#8f83d8" stop-opacity="0"/></radialGradient>'
    return {'divider': doc(360, 40, divider, fade('l', silver)), 'frame': doc(120, 120, frame), 'mark': doc(48, 48, fill(crescent(23, 25, 19) + star(34, 15, 8), '#fff')), 'icon': doc(80, 80, icon, glow), 'edge': doc(144, 24, edge)}


def wildwood():
    moss, dark, warm = '#b9c45c', '#55702f', '#e0a25a'
    vine = 'M180,20 C160,8 146,30 124,20 C104,11 92,28 70,20 C48,13 30,22 4,20 M180,20 C200,8 214,30 236,20 C256,11 268,28 290,20 C312,13 330,22 356,20'
    leaves = ''.join(leaf(x, y, n, a) for x, y, n, a in ((150, 18, 13, -120), (140, 22, 12, 60), (124, 20, 13, -110), (108, 16, 11, 70), (92, 21, 12, -115), (74, 21, 10, 70), (56, 17, 9, -120)))
    mirrored = f'<g transform="translate(360 0) scale(-1 1)">{fill(leaves, moss)}</g>'
    divider = stroke(vine, 'url(#l)', 1.5) + fill(leaves, moss) + mirrored + fill(leaf(180, 32, 24, -90, 0.5), warm) + fill(leaf(180, 30, 20, -148, 0.44) + leaf(180, 30, 20, -32, 0.44), moss) + stroke('M180,32 V14', '#7a4a1c', 1)
    stem = 'M60,2 C44,1 36,5 26,3 C12,1 2,6 3,20 C4,32 1,42 2,60'
    foliage = ''.join(leaf(x, y, n, a) for x, y, n, a in ((8, 8, 15, 45), (22, 4, 10, 62), (4, 22, 10, 28)))
    frame = corners(stroke(stem, dark, 1.8) + fill(foliage, '#7a9040'))
    wreath = ''.join(leaf(40 + math.cos(a) * 29, 40 + math.sin(a) * 29, 15, math.degrees(a) + 90 + k, 0.4) for i, a in ((i, math.tau * i / 12) for i in range(12)) for k in (-38, 26))
    icon = f'<circle cx="40" cy="40" r="28" fill="#1c2a17" stroke="{dark}" stroke-width="2"/>' + fill(wreath, '#7f9a3c') + ''.join(f'<circle cx="{f(40 + math.cos(a) * 30)}" cy="{f(40 + math.sin(a) * 30)}" r="2.3" fill="{warm}"/>' for a in (math.tau * (i + 0.5) / 6 for i in range(6)))
    rng = random.Random(6)
    grass, x = '', 0
    while x < 240:
        h, k = rng.uniform(7, 22), rng.uniform(-6, 6)
        x0 = x
        grass += f'M{f(x0)},26 Q{f(x0 + 1 + k * 0.3)},{f(26 - h * 0.5)} {f(x0 + 2 + k)},{f(26 - h)} Q{f(x0 + 4 + k * 0.3)},{f(26 - h * 0.5)} {f(x0 + 5)},26 Z '
        x += rng.uniform(2.5, 5)
    edge = fill('M0,23 H240 V26 H0 Z ' + grass, '#192418')
    return {'divider': doc(360, 40, divider, fade('l', moss)), 'frame': doc(120, 120, frame), 'mark': doc(48, 48, fill(leaf(24, 44, 42, -90, 0.42) + leaf(24, 43, 24, -152, 0.44) + leaf(24, 43, 24, -28, 0.44), '#fff')), 'icon': doc(80, 80, icon), 'edge': doc(240, 26, edge)}


if __name__ == '__main__':
    for name, files in (('throne', throne()), ('moonlit', moonlit()), ('wildwood', wildwood())):
        out = OUT / name / 'ornament'
        out.mkdir(parents=True, exist_ok=True)
        for file, content in files.items():
            (out / f'{file}.svg').write_text(content, encoding='utf-8', newline='\n')
        print(name, ' '.join(f'{file}:{len(content) / 1024:.1f}k' for file, content in files.items()))

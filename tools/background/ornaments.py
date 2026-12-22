"""Ornaments of the medieval designs (docs/dizajny.md) – small SVGs their stylesheets put on titles, cards and edges:

  divider  under a title          frame    9-slice border of a card (slice 40)
  mark     a single charge (mask) icon     behind the icons of the cards
  pattern  a tile for the page    edge     the upper edge of the footer (a tile)

Written to frontend/public/img/designs/<id>/ornament/. Run in the artgen image from the repo root:
docker run --rm -v "$PWD:/work" -w /work --entrypoint python kd1035-artgen tools/background/ornaments.py
"""

import math
import random
from pathlib import Path

from generate import f, merlons
from medieval import glass, gothic, lily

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
    gold, dim = '#e8b765', '#9a6a3c'
    diamond = lambda x, y, r: f'M{x},{y - r} L{x + r},{y} L{x},{y + r} L{x - r},{y} Z '  # noqa: E731
    divider = stroke('M0,20 H146 M214,20 H360', 'url(#l)', 1.4) + stroke('M60,25 H138 M222,25 H300', 'url(#l)', 0.8)
    divider += fill(lily(180, 28, 0.95), gold) + fill(diamond(150, 20, 5) + diamond(210, 20, 5), gold) + fill(diamond(138, 20, 2.6) + diamond(222, 20, 2.6), '#c8323c')
    # a double line, the inner one stepping back before a quatrefoil in the corner
    inner = 'M60,8 H30 A8,8 0 0 1 22,16 H16 V22 A8,8 0 0 1 8,30 V60'
    quatre = ''.join(f'<circle cx="{12 + dx}" cy="{12 + dy}" r="3.1" fill="{gold}"/>' for dx, dy in ((-3, 0), (3, 0), (0, -3), (0, 3))) + '<circle cx="12" cy="12" r="2" fill="#8f1f2f"/>'
    frame = corners(stroke('M60,1 H1 V60', dim, 1.6) + stroke(inner, gold, 1.1, ' stroke-opacity="0.6"') + quatre)
    rng = random.Random(4)
    clip, panes = glass(rng, 11, 75, 42, 70, 'g', cell=9, dim=0.55)
    icon = fill(gothic(6, 78, 52, 76, 0.66), '#1a0a10') + panes + fill(gothic(11, 75, 42, 70, 0.66), '#150a0e', ' fill-opacity="0.45"') + stroke(gothic(6, 78, 52, 76, 0.66), gold, 2)
    tile = fill(lily(40, 50, 1.25) + lily(120, 130, 1.25), gold, ' fill-opacity="0.035"')
    tile += stroke('M80,0 C96,24 96,56 80,80 C64,56 64,24 80,0 M0,80 C16,104 16,136 0,160 M160,80 C144,104 144,136 160,160 M80,80 C96,104 96,136 80,160 C64,136 64,104 80,80 M0,0 C16,24 16,56 0,80 M160,0 C144,24 144,56 160,80', gold, 1, ' stroke-opacity="0.028"')
    edge = ''.join(fill(f'M{i * 24},4 h22 v10 h-22 Z', c) for i, c in enumerate(('#8f1f2f', '#b9823a', '#26468f', '#8f1f2f', '#2a6b52', '#26468f', '#b9823a', '#5a3080')))
    edge = fill('M0,0 H192 V20 H0 Z', '#2a1218') + edge + fill('M0,0 H192 V2 H0 Z M0,16 H192 V18 H0 Z', gold, ' fill-opacity="0.55"')
    return {'divider': doc(360, 40, divider, fade('l', gold)), 'frame': doc(120, 120, frame), 'mark': doc(40, 48, fill(lily(20, 36, 1.35), '#fff')), 'icon': doc(64, 80, icon, clip), 'pattern': doc(160, 160, tile), 'edge': doc(192, 20, edge)}


def moonlit():
    silver, dim = '#cfcaf5', '#6f68a8'
    curl = lambda x, k: f'M{x},20 C{x + k * 14},8 {x + k * 34},8 {x + k * 34},20 C{x + k * 34},28 {x + k * 22},28 {x + k * 22},20 C{x + k * 22},16 {x + k * 28},16 {x + k * 28},20 '  # noqa: E731
    divider = stroke('M0,20 H118 M242,20 H360', 'url(#l)', 1.2) + stroke(curl(154, -1) + curl(206, 1), silver, 1.5)
    divider += fill(crescent(180, 20, 11), silver) + fill(star(184, 17, 4.4), '#fff') + fill(star(112, 20, 5) + star(248, 20, 5), silver)
    swirl = 'M60,1.5 H22 C8,1.5 1.5,8 1.5,22 V60'
    vines = 'M34,8 C22,6 8,10 8,24 C8,32 18,33 18,26 C18,22 13,22 13,26 M8,34 C6,22 10,8 24,8 C32,8 33,18 26,18 C22,18 22,13 26,13 M44,8 C40,8 38,11 36,8 M8,44 C8,40 11,38 8,36'
    frame = corners(stroke(swirl, dim, 1.6) + stroke(vines, silver, 1.15, ' stroke-opacity="0.75"') + fill(star(22, 22, 4), silver, ' fill-opacity="0.8"'))
    icon = '<circle cx="40" cy="40" r="38" fill="url(#g)"/><circle cx="40" cy="40" r="30" fill="#2b2558" stroke="#cfcaf5" stroke-opacity="0.6" stroke-width="1.4"/>' + fill(crescent(40, 40, 30), '#cfcaf5', ' fill-opacity="0.32"')
    icon += fill(star(66, 16, 5) + star(12, 58, 3.6) + star(20, 14, 2.8), '#f4efff')
    rng = random.Random(8)
    tile = ''.join(f'<circle cx="{f(rng.uniform(0, 320))}" cy="{f(rng.uniform(0, 320))}" r="{rng.choice([0.7, 0.9, 1.2])}" fill="#e6e0ff" fill-opacity="{rng.uniform(0.08, 0.3):.2f}"/>' for _ in range(46)) + fill(star(74, 96, 4) + star(236, 220, 5), '#e6e0ff', ' fill-opacity="0.2"')
    edge = fill(f'M0,24 V12 H144 V24 Z {merlons(0, 12, 144, 14, 10, 12)}', '#181530')
    glow = '<radialGradient id="g"><stop offset="0.6" stop-color="#8f83d8" stop-opacity="0.5"/><stop offset="1" stop-color="#8f83d8" stop-opacity="0"/></radialGradient>'
    return {'divider': doc(360, 40, divider, fade('l', silver)), 'frame': doc(120, 120, frame), 'mark': doc(48, 48, fill(crescent(23, 25, 19) + star(34, 15, 8), '#fff')), 'icon': doc(80, 80, icon, glow), 'pattern': doc(320, 320, tile), 'edge': doc(144, 24, edge)}


def wildwood():
    moss, dark, warm = '#b9c45c', '#55702f', '#e0a25a'
    vine = 'M180,20 C160,8 146,30 124,20 C104,11 92,28 70,20 C48,13 30,22 4,20 M180,20 C200,8 214,30 236,20 C256,11 268,28 290,20 C312,13 330,22 356,20'
    leaves = ''.join(leaf(x, y, n, a) for x, y, n, a in ((150, 18, 13, -120), (140, 22, 12, 60), (124, 20, 13, -110), (108, 16, 11, 70), (92, 21, 12, -115), (74, 21, 10, 70), (56, 17, 9, -120)))
    mirrored = f'<g transform="translate(360 0) scale(-1 1)">{fill(leaves, moss)}</g>'
    divider = stroke(vine, 'url(#l)', 1.5) + fill(leaves, moss) + mirrored + fill(leaf(180, 32, 24, -90, 0.5), warm) + fill(leaf(180, 30, 20, -148, 0.44) + leaf(180, 30, 20, -32, 0.44), moss) + stroke('M180,32 V14', '#7a4a1c', 1)
    stem = 'M60,2 C44,1 36,5 26,3 C12,1 2,6 3,20 C4,32 1,42 2,60'
    twig = 'M26,3 C22,10 26,16 20,20 C14,24 10,20 3,24'
    foliage = ''.join(leaf(x, y, n, a) for x, y, n, a in ((12, 7, 15, 40), (22, 4, 11, 70), (4, 18, 11, 22), (34, 3, 10, 58), (3, 32, 10, 34), (20, 19, 11, 50), (46, 2.5, 8, 60), (2, 45, 8, 32)))
    frame = corners(stroke(stem, dark, 1.8) + stroke(twig, dark, 1.2) + fill(foliage, '#8ba544') + f'<circle cx="17" cy="21" r="2.2" fill="{warm}"/><circle cx="21" cy="17" r="2.2" fill="{warm}"/>')
    wreath = ''.join(leaf(40 + math.cos(a) * 29, 40 + math.sin(a) * 29, 15, math.degrees(a) + 90 + k, 0.4) for i, a in ((i, math.tau * i / 12) for i in range(12)) for k in (-38, 26))
    icon = f'<circle cx="40" cy="40" r="28" fill="#1c2a17" stroke="{dark}" stroke-width="2"/>' + fill(wreath, '#7f9a3c') + ''.join(f'<circle cx="{f(40 + math.cos(a) * 30)}" cy="{f(40 + math.sin(a) * 30)}" r="2.3" fill="{warm}"/>' for a in (math.tau * (i + 0.5) / 6 for i in range(6)))
    rng = random.Random(6)
    tile = fill(''.join(leaf(rng.uniform(20, 220), rng.uniform(20, 220), rng.uniform(16, 30), rng.uniform(0, 360)) for _ in range(9)), moss, ' fill-opacity="0.035"')
    grass, x = '', 0
    while x < 240:
        h, k = rng.uniform(7, 22), rng.uniform(-6, 6)
        x0 = x
        grass += f'M{f(x0)},26 Q{f(x0 + 1 + k * 0.3)},{f(26 - h * 0.5)} {f(x0 + 2 + k)},{f(26 - h)} Q{f(x0 + 4 + k * 0.3)},{f(26 - h * 0.5)} {f(x0 + 5)},26 Z '
        x += rng.uniform(2.5, 5)
    edge = fill('M0,23 H240 V26 H0 Z ' + grass, '#192418')
    return {'divider': doc(360, 40, divider, fade('l', moss)), 'frame': doc(120, 120, frame), 'mark': doc(48, 48, fill(leaf(24, 44, 42, -90, 0.42) + leaf(24, 43, 24, -152, 0.44) + leaf(24, 43, 24, -28, 0.44), '#fff')), 'icon': doc(80, 80, icon), 'pattern': doc(240, 240, tile), 'edge': doc(240, 26, edge)}


if __name__ == '__main__':
    for name, files in (('throne', throne()), ('moonlit', moonlit()), ('wildwood', wildwood())):
        out = OUT / name / 'ornament'
        out.mkdir(parents=True, exist_ok=True)
        for file, content in files.items():
            (out / f'{file}.svg').write_text(content, encoding='utf-8', newline='\n')
        print(name, ' '.join(f'{file}:{len(content) / 1024:.1f}k' for file, content in files.items()))

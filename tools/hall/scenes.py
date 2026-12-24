"""The Hall of Fame in the switchable designs (docs/dizajny.md; Gether 22. 12. 2026: "hall of fame tiež tematicky
prispôsobiť novým témam"). The default design keeps the knights' tournament (tournament.py); here the same three
pictures – the page's background, the decor behind the zero stones, the pavilion behind the clowns – are
  fjord  a northern gathering: longships under the aurora, a wall of shields on the snow
  oasis  a caravan camp at sunset: pavilions, palms, a mud-brick wall
  jade   the court of a mountain palace: gate pavilions, lanterns, a red balustrade
  siege  a war camp: tents, trebuchets and fires behind a palisade
  throne    the gallery of a dark hall: plain columns, one tall window, a carpet
  moonlit   a feast under the moon in the courtyard of the castle
  wildwood  a clearing in the forest: a stone circle, round tents, garlands of lanterns
  mist      a meadow below the keep: ridges in the fog, a few pines
Written to frontend/public/img/designs/<id>/hall/{arena,zero,mascots}.svg; the banners are CSS (hall-tournament.scss).
Run from the repo root:
docker run --rm -v "$PWD:/work" -w /work --entrypoint python kd1035-artgen tools/hall/scenes.py [fjord …]"""

import math
import random
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path[:0] = [str(ROOT / 'tools' / 'background'), str(ROOT / 'tools' / 'hall')]

import designs as d  # noqa: E402
import medieval as m  # noqa: E402
from generate import merlons, pine, rect, smooth  # noqa: E402
from tournament import corner, f, svg  # noqa: E402

W, H = 1600, 1000
HORIZON = 600


def vgrad(gid, stops):
    s = ''.join(f'<stop offset="{o}" stop-color="{c}"' + (f' stop-opacity="{a[0]}"' if a else '') + '/>' for o, c, *a in stops)
    return f'<linearGradient id="{gid}" x1="0" y1="0" x2="0" y2="1">{s}</linearGradient>'


def glow(gid, color, opacity):
    return d.spot(gid, color, opacity)


def sky(gid='sky'):
    return f'<rect width="{W}" height="{H}" fill="url(#{gid})"/>'


def ground(top, gid, wave=0.0, rng=None):
    n = 10
    pts = [(-20 + (W + 40) * i / n, top + (rng.uniform(-wave, wave) if rng else 0)) for i in range(n + 1)]
    return f'<path d="{smooth(pts)} L{W + 20},{H} L-20,{H} Z" fill="url(#{gid})"/>'


def fire(rng, x, y, w, h, gid='fire'):
    outer, inner = d.flame(rng, x, y, w, h)
    return f'<circle cx="{f(x)}" cy="{f(y - h * 0.4)}" r="{f(h * 2)}" fill="url(#{gid})"/>' + d.path(outer, '#ff8a35') + d.path(inner, '#ffe0a0')


def scene(arena, defs, zero, mascots, small_defs=''):
    return {
        'arena.svg': svg(W, H, arena, defs, 'xMidYMin slice'),
        'zero.svg': corner(600, 300, zero, small_defs),
        'mascots.svg': corner(600, 360, mascots, small_defs),
    }


def plinths(light, dark):
    """what the three gravestones (hall-corners.scss) stand on"""
    return ''.join(f'<path d="M{x - 66},204 h132 v44 h12 v20 h-156 v-20 h12 Z" fill="{dark}"/><path d="M{x - 78},248 h156 v4 h-156 Z" fill="{light}"/>' for x in (97, 287, 480))


def cloth_panel(x0, x1, top, bottom, n, a, b, sag=0.0):
    """vertical stripes between two edges; the top edge may sag"""
    out = ''
    w = (x1 - x0) / n
    for i in range(n):
        out += f'<path d="M{f(x0 + i * w)},{f(top)} q{f(w / 2)},{f(sag)} {f(w)},0 V{f(bottom)} h{f(-w)} Z" fill="{b if i % 2 else a}"/>'
    return out


# ---------------------------------------------------------------- fjord

WOOD = '#2b211d'


def shield(x, y, r, a, b):
    out = f'<circle cx="{f(x)}" cy="{f(y)}" r="{f(r)}" fill="{a}"/>'
    out += f'<path d="M{f(x)},{f(y - r)} A{f(r)},{f(r)} 0 0 1 {f(x + r)},{f(y)} H{f(x - r)} A{f(r)},{f(r)} 0 0 0 {f(x)},{f(y + r)} Z" fill="{b}"/>'
    return out + f'<circle cx="{f(x)}" cy="{f(y)}" r="{f(r)}" fill="none" stroke="#1d1613" stroke-width="{f(r * 0.13)}"/><circle cx="{f(x)}" cy="{f(y)}" r="{f(r * 0.24)}" fill="#a9b9bf" stroke="#1d1613" stroke-width="1.5"/>'


def axe(x, y, s, ang):
    """a bearded axe standing in the ground"""
    return (
        f'<g transform="translate({f(x)} {f(y)}) rotate({ang}) scale({s})"><path d="M-3.5,0 V-150 h7 V0 Z" fill="#6b4a33"/>'
        '<path d="M3,-146 C18,-150 30,-158 40,-168 C46,-146 44,-122 32,-104 C28,-118 16,-124 3,-126 Z" fill="#b9c9d0"/>'
        '<path d="M40,-168 C46,-146 44,-122 32,-104 C38,-124 40,-146 34,-162 Z" fill="#e6f1f5"/></g>'
    )


def sword(x, y, s, ang, blade='#aebcc4', hilt='#c08a3c'):
    return (
        f'<g transform="translate({f(x)} {f(y)}) rotate({ang}) scale({s})"><path d="M-6,0 V-112 h12 V0 Z" fill="{blade}"/><path d="M0,0 V-112 h6 V0 Z" fill="#000" fill-opacity="0.22"/>'
        f'<path d="M-24,-112 h48 v-9 h-48 Z M-4,-121 h8 v-30 h-8 Z" fill="{hilt}"/><circle cy="-156" r="8" fill="{hilt}"/></g>'
    )


def longhouse_tent(cx, base, w, h):
    """a striped A-frame of sailcloth on carved beams"""
    n, out = 8, ''
    for i in range(n):
        xa, xb = cx - w / 2 + w * i / n, cx - w / 2 + w * (i + 1) / n
        out += f'<path d="M{f(cx)},{f(base - h)} L{f(xa)},{base} L{f(xb)},{base} Z" fill="{"#dbe5e6" if i % 2 else "#2f6d86"}"/>'
    out += f'<path d="M{f(cx)},{f(base - h * 0.62)} L{f(cx - w * 0.15)},{base} H{f(cx + w * 0.15)} Z" fill="#0d1318"/><path d="M{f(cx)},{f(base - h * 0.5)} L{f(cx - w * 0.09)},{base} H{f(cx + w * 0.09)} Z" fill="#ffb45c" fill-opacity="0.5"/>'
    for side in (-1, 1):  # the beams cross at the top and end in dragon heads
        x = cx + side * w * 0.52
        tx, ty = cx - side * w * 0.13, base - h * 1.25
        out += f'<path d="M{f(x)},{base} L{f(tx)},{f(ty)}" stroke="#4a3326" stroke-width="11" stroke-linecap="round"/>'
        out += f'<path d="M{f(tx + side * 5)},{f(ty + 10)} q{f(-side * 4)},-30 {f(-side * 30)},-34 q{f(-side * 14)},0 {f(-side * 22)},10 l{f(side * 18)},4 l{f(-side * 14)},8 q{f(side * 18)},4 {f(side * 24)},22 Z" fill="#4a3326"/>'
    return out


def fjord(rng):
    defs = vgrad('sky', [(0, '#081521'), (0.3, '#123546'), (0.48, '#2c6470'), (0.6, '#7fb0ad'), (1, '#7fb0ad')])
    defs += vgrad('water', [(0, '#6fa3a8'), (1, '#1d4250')]) + vgrad('snow', [(0, '#9db8c3'), (0.22, '#577988'), (1, '#1b3340')]) + vgrad('alp', [(0, '#3f6577'), (1, '#5f8c97')])
    body = sky() + ''.join(
        f'<circle cx="{f(rng.uniform(0, W))}" cy="{f(rng.uniform(0, 330))}" r="{rng.choice([0.9, 1.2, 1.7])}" fill="#e8f6ff" fill-opacity="{rng.uniform(0.3, 0.9):.2f}"/>' for _ in range(120)
    )
    for i, (low, y0, tall, phase, alpha) in enumerate((('#58e0a8', 300, 190, 0.4, 0.5), ('#7ee7c4', 210, 150, 2.6, 0.34))):
        defs += vgrad(f'a{i}', [(0, '#3a86a0', 0), (0.6, '#3aa98f', 0.35), (0.94, low, 0.9), (1, low, 0)])
        x, step = -40, 22
        while x < W + 40:
            y, y2 = (y0 + 46 * math.sin(v / 210 + phase) + 20 * math.sin(v / 83 + phase * 2) for v in (x, x + step))
            fold = 0.55 + 0.45 * math.sin(x / 71 + phase * 3)
            t = tall * (0.6 + 0.6 * fold) * rng.uniform(0.85, 1.1)
            body += f'<path d="M{f(x)},{f(y)} L{f(x + 16)},{f(y - t)} L{f(x + step + 17)},{f(y2 - t)} L{f(x + step + 1)},{f(y2)} Z" fill="url(#a{i})" fill-opacity="{alpha * (0.4 + 0.6 * fold):.2f}"/>'
            x += step
    for x, top, half in ((60, 330, 300), (1540, 320, 310), (330, 420, 220), (1290, 410, 230), (590, 480, 170), (1040, 474, 180), (810, 510, 150)):
        outline, shade = d.alp(rng, x, top, 566, half)
        body += d.path(outline, 'url(#alp)') + d.path(shade, '#24485a', ' fill-opacity="0.6"')
        body += d.path(f'M{x},{top} l{f(-half * 0.17)},{f((566 - top) * 0.24)} l{f(half * 0.08)},-8 l{f(half * 0.07)},16 l{f(half * 0.09)},-14 l{f(half * 0.09)},8 Z', d.SNOW, ' fill-opacity="0.9"')
    body += f'<rect y="560" width="{W}" height="120" fill="url(#water)"/>'
    for x, y, s in ((250, 606, 0.78), (560, 588, 0.5), (820, 600, 0.68), (1090, 588, 0.5), (1370, 608, 0.8)):
        body += d.longship(x, y, s)
    body += d.path(''.join(f'M{f(x)},{f(y)} h{f(n)} v2 h{f(-n)} Z ' for x, y, n in ((rng.uniform(0, W), rng.uniform(572, 640), rng.uniform(30, 110)) for _ in range(40))), '#d6ecea', ' fill-opacity="0.35"')
    trees = ''.join(pine(rng, x, 668 + rng.uniform(-6, 8), h) for x, h in ((20, 190), (76, 140), (128, 100), (1580, 200), (1520, 146), (1468, 104)))
    body += d.path(trees, '#0f2531') + ground(660, 'snow', 5, rng)
    # the wall of shields in front of the ships
    body += ''.join(f'<path d="M{x},690 V{f(612 + rng.uniform(-8, 8))}" stroke="{WOOD}" stroke-width="4"/>' for x in range(14, W, 74))
    paints = (('#2f6d86', '#c9d8dc'), ('#a0452f', '#e2d6c4'), ('#1f4657', '#8fb9c6'), ('#7c3626', '#c9d8dc'))
    body += ''.join(shield(x, 690, 31, *paints[i % 4]) for i, x in enumerate(range(8, W + 20, 53)))
    snow = '<path d="M0,300 V264 Q150,238 300,250 T600,262 V300 Z" fill="#45636f"/>'
    zero = axe(84, 268, 1.05, -12) + sword(166, 264, 0.95, 9) + sword(462, 264, 0.95, -8) + axe(528, 268, 1.05, 13) + snow
    mascots = longhouse_tent(300, 338, 400, 250) + '<path d="M0,360 V332 Q160,314 300,328 T600,330 V360 Z" fill="#45636f"/>'
    return scene(body, defs, zero, mascots)


# ---------------------------------------------------------------- oasis


def pavilion(cx, base, w, h, a, b, tip='#ffd193', stripes=8):
    """a caravan pavilion: a sagging pointed roof with a scalloped valance, curtains drawn from a dark entrance"""
    wall = base - h * 0.46
    out = cloth_panel(cx - w / 2, cx + w / 2, wall, base, stripes, a, b)
    out += f'<path d="M{f(cx)},{f(base - h * 0.42)} Q{f(cx - w * 0.17)},{f(base - h * 0.2)} {f(cx - w * 0.15)},{f(base)} H{f(cx + w * 0.15)} Q{f(cx + w * 0.17)},{f(base - h * 0.2)} {f(cx)},{f(base - h * 0.42)} Z" fill="#1d0f1c"/>'
    e = w * 0.6
    for i in range(stripes):
        xa, xb = cx - e + 2 * e * i / stripes, cx - e + 2 * e * (i + 1) / stripes
        out += (
            f'<path d="M{f(cx)},{f(base - h)} Q{f(cx + (xa - cx) * 0.34)},{f(wall - h * 0.13)} {f(xa)},{f(wall)} q{f((xb - xa) / 2)},{f(h * 0.13)} {f(xb - xa)},0 '
            f'Q{f(cx + (xb - cx) * 0.34)},{f(wall - h * 0.13)} {f(cx)},{f(base - h)} Z" fill="{a if i % 2 else b}"/>'
        )
    out += f'<path d="M{f(cx - 1.5)},{f(base - h + 4)} v{f(-h * 0.16)} h3 v{f(h * 0.16)} Z" fill="#3a1f2c"/>' + d.path(d.moon_tip(cx, base - h * 1.15, max(4, h * 0.035)), tip)
    return out


def scimitar(x, y, s, ang):
    return (
        f'<g transform="translate({f(x)} {f(y)}) rotate({ang}) scale({s})"><path d="M-5,-116 C-10,-76 -2,-34 22,0 L32,-4 C16,-40 12,-78 9,-116 Z" fill="#cdbfb4"/>'
        '<path d="M9,-116 C12,-78 16,-40 32,-4 L28,-3 C10,-40 5,-78 3,-116 Z" fill="#000" fill-opacity="0.18"/>'
        '<path d="M-20,-114 q22,-14 46,0 v-9 q-24,-12 -46,0 Z M-3,-122 q-4,-18 4,-34 l9,3 q-6,14 -3,31 Z" fill="#d9954a"/></g>'
    )


def oasis(rng):
    defs = vgrad('sky', [(0, '#2a1440'), (0.2, '#5c2653'), (0.38, '#b04a5c'), (0.52, '#ee8a5e'), (0.62, '#ffc27e'), (1, '#ffc27e')])
    defs += vgrad('sun', [(0, '#fff0cc'), (1, '#ffab6a')]) + vgrad('far', [(0, '#a4486a'), (1, '#dd8064')]) + vgrad('city', [(0, '#6d2e58'), (1, '#a54c5c')])
    defs += vgrad('dune', [(0, '#d98a56'), (0.35, '#96504a'), (1, '#3a1c33')]) + glow('g', '#ff9a68', 0.6) + glow('lamp', '#ffcf80', 0.8)
    body = sky() + f'<circle cx="800" cy="440" r="620" fill="url(#g)"/><circle cx="800" cy="440" r="150" fill="url(#sun)"/>'
    for cx, cy, n in ((330, 300, 420), (1240, 260, 460), (960, 372, 300), (600, 420, 280)):
        body += f'<path d="M{cx - n / 2},{cy} Q{cx},{cy - 14} {cx + n / 2},{cy} Q{cx},{cy + 6} {cx - n / 2},{cy} Z" fill="#c9596a" fill-opacity="0.6"/>'
    mesa = ''
    for x, top, w in ((120, 470, 300), (430, 510, 200), (1190, 506, 220), (1500, 462, 320)):
        mesa += f'M{f(x - w * 0.72)},620 L{f(x - w * 0.54)},{f(top + 60)} L{f(x - w / 2)},{f(top + 6)} L{f(x - w * 0.2)},{top} L{f(x + w * 0.24)},{f(top + 5)} L{f(x + w / 2)},{f(top + 10)} L{f(x + w * 0.56)},{f(top + 64)} L{f(x + w * 0.74)},620 Z '
    body += d.path(mesa, 'url(#far)')
    # a white city far away
    town = rect(560, 540, 480, 80)
    for x, r in ((640, 26), (720, 34), (800, 52), (880, 34), (960, 26)):
        town += rect(x - r, 548 - r * 0.4, 2 * r, 80) + d.onion(x, 548 - r * 0.4, r)
    for x in (590, 684, 916, 1010):
        town += ''.join(d.minaret(x, 600, 12, 130))
    body += d.path(town, 'url(#city)')
    body += d.path(''.join(d.palm(rng, x, 640, h, lean) for x, h, lean in ((40, 270, 0.12), (120, 200, -0.1), (460, 130, 0.1), (1130, 136, -0.1), (1490, 210, 0.1), (1572, 280, -0.12))), '#3f1d3a')
    body += d.path(''.join(d.camel(x, 606, 0.62) for x in (500, 556, 1050, 1106)), '#4a213f')
    colours = [('#7a2f55', '#ffd9a0'), ('#1f6f73', '#f6e3c4'), ('#c4553f', '#ffe2b3'), ('#4a2a63', '#f4b05c')]
    for i, (x, w, h) in enumerate(((210, 150, 150), (390, 112, 112), (660, 128, 128), (800, 160, 158), (940, 128, 128), (1230, 112, 112), (1400, 150, 150))):
        body += pavilion(x, 640, w, h, *colours[i % 4], stripes=6)
    body += ground(634, 'dune', 5, rng)
    # a low mud-brick wall with lamps
    wall = f'M0,690 V664 H{W} V690 Z ' + ''.join(f'M{x},668 v-14 l9,-9 l9,9 v14 Z ' for x in range(6, W, 40))
    body += d.path(wall, '#7c3f45') + f'<rect y="686" width="{W}" height="6" fill="#4d2536"/>'
    for x in range(105, W, 200):
        body += f'<circle cx="{x}" cy="640" r="34" fill="url(#lamp)"/><path d="M{x - 7},650 l-3,-14 l10,-9 l10,9 l-3,14 Z" fill="#ffe2a0"/><path d="M{x - 10},637 l10,-13 l10,13 Z M{x - 8},650 h16 v4 h-16 Z" fill="#3a1c2c"/>'
    sand = '<path d="M0,300 V258 Q120,232 260,256 T600,250 V300 Z" fill="#6d3a40"/><path d="M0,300 V280 Q200,256 380,276 T600,272 V300 Z" fill="#532a36"/>'
    zero = scimitar(74, 270, 1.05, -10) + scimitar(156, 262, 0.9, 14) + scimitar(452, 266, 0.9, -16) + scimitar(520, 264, 1.05, 8) + sand
    mascots = pavilion(300, 340, 330, 300, '#7a2f55', '#ffc779', stripes=8) + '<path d="M0,360 V336 Q160,318 320,334 T600,330 V360 Z" fill="#5f313a"/>'
    return scene(body, defs, zero, mascots)


# ---------------------------------------------------------------- jade

VERMILION, ROOF = '#b63f2a', '#1d4238'


def lantern(x, y, r):
    return (
        f'<circle cx="{f(x)}" cy="{f(y)}" r="{f(r * 3)}" fill="url(#lamp)"/><ellipse cx="{f(x)}" cy="{f(y)}" rx="{f(r)}" ry="{f(r * 0.86)}" fill="#e2553a"/>'
        f'<ellipse cx="{f(x)}" cy="{f(y)}" rx="{f(r * 0.42)}" ry="{f(r * 0.86)}" fill="#ff8a5f"/><path d="M{f(x - r * 0.45)},{f(y - r * 0.98)} h{f(r * 0.9)} v{f(r * 0.24)} h{f(-r * 0.9)} Z M{f(x - r * 0.45)},{f(y + r * 0.74)} h{f(r * 0.9)} v{f(r * 0.24)} h{f(-r * 0.9)} Z M{f(x - 1)},{f(y + r * 0.9)} h2 v{f(r * 0.9)} h-2 Z" fill="#e2c272"/>'
    )


def stone_lantern(x, y, s):
    p = f'<circle cx="{x}" cy="{f(y - 78 * s)}" r="{f(48 * s)}" fill="url(#lamp)"/>'
    p += d.path(rect(x - 20 * s, y - 12 * s, 40 * s, 12 * s) + rect(x - 8 * s, y - 56 * s, 16 * s, 46 * s) + rect(x - 19 * s, y - 62 * s, 38 * s, 8 * s) + rect(x - 15 * s, y - 92 * s, 30 * s, 32 * s), '#8fa598')
    return p + d.path(rect(x - 8 * s, y - 86 * s, 16 * s, 20 * s), '#ffcf8a') + d.path(d.eaves(x, y - 90 * s, 62 * s, 20 * s) + rect(x - 4 * s, y - 118 * s, 8 * s, 10 * s), '#6f887b')


def gate(cx, base, w, h, tiers=2, curtain=False):
    """a palace pavilion: vermilion columns under roofs with upturned corners"""
    out, y = '', base
    for i in range(tiers):
        ww, hh = w * (1 - 0.3 * i), h * (0.46 if i == 0 else 0.17)
        x0 = cx - ww * 0.42
        out += d.path(rect(x0, y - hh, ww * 0.84, hh), '#ffcf8a' if not curtain or i else '#2a1210', ' fill-opacity="0.75"' if not curtain or i else '')
        if curtain and i == 0:
            for side in (-1, 1):
                for k in range(4):
                    a, b = ww * (0.42 - k * 0.05), ww * (0.42 - (k + 1) * 0.05)
                    out += f'<path d="M{f(cx + side * a)},{f(y - hh)} H{f(cx + side * b)} Q{f(cx + side * (b + ww * 0.02))},{f(y - hh * 0.5)} {f(cx + side * (0.32 * ww + b * 0.25))},{y} H{f(cx + side * a)} Z" fill="{"#c8442c" if k % 2 else "#a5321f"}"/>'
        n = 5 if i == 0 else 4
        cols = [0, n - 1] if curtain and i == 0 else range(n)
        out += d.path(''.join(rect(x0 + (ww * 0.84 - w * 0.03) * k / (n - 1), y - hh, w * 0.03, hh) for k in cols), VERMILION)
        out += d.path(rect(cx - ww * 0.46, y - hh, ww * 0.92, h * 0.045), '#7d2a1b') + d.path(rect(cx - ww * 0.42, y - hh + h * 0.045, ww * 0.84, h * 0.02), '#e2c272')
        y -= hh
        rh = h * (0.2 if i == 0 else 0.18)
        out += d.path(d.eaves(cx, y + h * 0.02, ww * 1.24, rh), ROOF) + f'<path d="M{f(cx - ww * 0.23)},{f(y + h * 0.02 - rh)} h{f(ww * 0.46)}" stroke="#e2c272" stroke-width="{f(max(2, h * 0.018))}"/>'
        y -= rh - h * 0.04
    return out


def jade(rng):
    defs = vgrad('sky', [(0, '#12302a'), (0.25, '#3a6759'), (0.45, '#84a894'), (0.6, '#c6d5b9'), (1, '#c6d5b9')])
    defs += vgrad('sun', [(0, '#e4573c'), (1, '#ec9767')]) + vgrad('k1', [(0, '#7ba08f'), (1, '#b4cab0')]) + vgrad('k2', [(0, '#3f7063'), (1, '#8db29d')])
    defs += vgrad('court', [(0, '#7f9a86'), (0.3, '#4b6c5d'), (1, '#152b24')]) + vgrad('mist', [(0, d.MIST, 0), (0.55, d.MIST, 0.75), (1, d.MIST, 0)]) + glow('lamp', '#ff9a5c', 0.5)
    body = sky() + '<circle cx="1180" cy="250" r="96" fill="url(#sun)"/>'
    for dx, dy, n in ((-150, 26, 240), (-60, 44, 300), (40, 8, 170)):
        body += f'<rect x="{1180 + dx}" y="{250 + dy}" width="{n}" height="7" rx="3.5" fill="{d.MIST}" fill-opacity="0.75"/>'
    body += d.path(''.join(d.karst(rng, x, top, 640, half) for x, top, half in ((90, 260, 90), (240, 330, 70), (470, 380, 64), (700, 350, 60), (900, 400, 60), (1330, 330, 72), (1510, 250, 92))), 'url(#k1)')
    body += d.path(''.join(d.karst(rng, x, top, 650, half) for x, top, half in ((10, 350, 90), (340, 430, 70), (610, 460, 60), (1060, 450, 66), (1420, 420, 74), (1600, 360, 90))), 'url(#k2)')
    body += f'<rect y="470" width="{W}" height="150" fill="url(#mist)"/>'
    body += d.path(d.cypress_pine(70, 646, 1.25) + d.cypress_pine(1530, 646, 1.25, -1) + d.cypress_pine(520, 640, 0.6) + d.cypress_pine(1082, 640, 0.6, -1), '#16382e')
    for x, w, h, t in ((250, 210, 170, 2), (1350, 210, 170, 2), (420, 130, 100, 1), (1180, 130, 100, 1), (640, 150, 128, 2), (960, 150, 128, 2), (800, 250, 240, 3)):
        body += gate(x, 640, w, h, t)
    body += f'<rect y="630" width="{W}" height="{H - 630}" fill="url(#court)"/>'
    # paving in perspective
    body += d.line(''.join(f'M{f(800 + (x - 800) * 0.8)},632 L{f(800 + (x - 800) * 3.4)},{H} ' for x in range(0, W + 1, 100)), '#17362c', 0.35, 2)
    body += d.line(''.join(f'M0,{y} H{W} ' for y in (742, 806, 896)), '#17362c', 0.3, 2)
    # lanterns on ropes over the court
    for x0, x1, y in ((-20, 420, 420), (420, 800, 452), (800, 1180, 452), (1180, 1620, 420)):
        sag = 44
        body += f'<path d="M{x0},{y} Q{(x0 + x1) / 2},{y + sag * 2} {x1},{y}" fill="none" stroke="#16332b" stroke-width="2"/>'
        for k in range(1, 6):
            t = k / 6
            body += lantern(x0 + (x1 - x0) * t, y + sag * 4 * t * (1 - t) + 13, 11)
    # the red balustrade
    rail = rect(0, 662, W, 9) + rect(0, 684, W, 6) + ''.join(rect(x, 652, 13, 52) for x in range(18, W, 104))
    rail += ''.join(rect(x + 13 + k * 23, 671, 5, 30) for x in range(18, W, 104) for k in range(4))
    body += d.path(rail, VERMILION) + d.path(''.join(rect(x - 3, 646, 19, 7) for x in range(18, W, 104)), '#e2c272')
    floor = '<path d="M0,300 V262 H600 V300 Z" fill="#2b463c"/><path d="M0,262 h600 v6 h-600 Z" fill="#5f7f6e"/>'
    stalks = ''.join(d.bamboo(rng, x, 268, h, lean) for x, h, lean in ((26, 560, 0.05), (74, 470, -0.03), (110, 390, 0.05), (574, 560, -0.05), (528, 470, 0.03), (490, 390, -0.05)))
    zero = d.path(stalks, '#7fae8c') + ''.join(stone_lantern(x, 264, 1.0) for x in (152, 448)) + floor
    mascots = gate(300, 334, 400, 268, 2, curtain=True) + lantern(128, 190, 17) + lantern(472, 190, 17) + '<path d="M40,360 V332 H560 V360 Z" fill="#2b463c"/><path d="M40,332 h520 v7 h-520 Z" fill="#5f7f6e"/>'
    return scene(body, defs, zero, mascots, glow('lamp', '#ff9a5c', 0.5))


# ---------------------------------------------------------------- siege


def war_tent(cx, base, w, h, a, b, torn=False):
    """a ridge tent of patched canvas with its flaps open"""
    n, out = 6, ''
    for i in range(n):
        xa, xb = cx - w / 2 + w * i / n, cx - w / 2 + w * (i + 1) / n
        out += f'<path d="M{f(cx + (xa - cx) * 0.12)},{f(base - h)} L{f(xa)},{base} H{f(xb)} L{f(cx + (xb - cx) * 0.12)},{f(base - h)} Z" fill="{b if i % 2 else a}"/>'
    out += f'<path d="M{f(cx)},{f(base - h * 0.74)} L{f(cx - w * 0.13)},{base} H{f(cx + w * 0.13)} Z" fill="#0d0807"/><path d="M{f(cx)},{f(base - h * 0.5)} L{f(cx - w * 0.07)},{base} H{f(cx + w * 0.07)} Z" fill="#ff9a45" fill-opacity="0.45"/>'
    if torn:
        out += f'<path d="M{f(cx - w * 0.3)},{f(base - h * 0.36)} l9,-22 l7,16 l8,-10 l2,30 l-12,-6 Z M{f(cx + w * 0.24)},{f(base - h * 0.2)} l6,-20 l10,8 l2,20 Z" fill="#160d0a"/>'
    out += f'<path d="M{f(cx)},{f(base - h + 3)} v{f(-h * 0.3)}" stroke="#140c0a" stroke-width="{f(max(2.5, h * 0.018))}"/><path d="M{f(cx)},{f(base - h * 1.3)} l{f(h * 0.24)},{f(h * 0.05)} l{f(-h * 0.07)},{f(h * 0.04)} l{f(h * 0.05)},{f(h * 0.06)} L{f(cx)},{f(base - h * 1.14)} Z" fill="#cf3a24"/>'
    return out


def siege(rng):
    defs = vgrad('sky', [(0, '#1a0f0c'), (0.2, '#46190f'), (0.4, '#a03a16'), (0.55, '#ef8130'), (0.62, '#ffb45c'), (1, '#ffb45c')])
    defs += vgrad('hill', [(0, '#6a2915'), (1, '#8f3b1a')]) + vgrad('ash', [(0, '#4a2a1e'), (0.3, '#2c1a14'), (1, '#120b09')]) + glow('fire', '#ff9a45', 0.7) + glow('g', '#ff8a35', 0.45)
    defs += vgrad('m', [(0, '#1c100d', 0.75), (1, '#5a2414', 0.6)])
    body = sky() + '<circle cx="1120" cy="560" r="560" fill="url(#g)"/>'
    for x, w, h, lean in ((300, 26, 380, 0.5), (760, 22, 330, 0.5), (1120, 38, 480, 0.4), (1460, 24, 320, 0.35)):
        body += d.smoke(rng, x, 570, w, h, lean, 'm')
    hill = smooth([(-20, 520), (160, 486), (340, 530), (560, 500), (760, 545), (980, 520), (1180, 476), (1400, 520), (1620, 490)])
    body += d.path(hill + f' L{W + 20},{H} L-20,{H} Z', 'url(#hill)')
    # the burning walls on the hill
    fort = rect(1010, 440, 260, 90) + merlons(1010, 440, 260, 10, 8, 10)
    for x, w, h in ((990, 44, 140), (1118, 52, 180), (1246, 44, 130)):
        fort += rect(x, 530 - h, w, h) + merlons(x - 4, 530 - h, w + 8, 10, 8, 10)
    body += ''.join(fire(rng, x, y, 34, h) for x, y, h in ((1060, 436, 52), (1144, 352, 62), (1210, 438, 46))) + d.path(fort, '#26120d')
    body += d.trebuchet(170, 612, 0.72) + d.trebuchet(600, 606, 0.56, loaded=True) + d.trebuchet(1450, 612, 0.72, -1)
    body += f'<rect y="604" width="{W}" height="{H - 604}" fill="url(#ash)"/>'
    canvas = [('#5a2a1c', '#c98a55'), ('#33211b', '#a5562c'), ('#6e1f15', '#d8a16c')]
    for i, (x, w, h) in enumerate(((60, 170, 110), (330, 150, 98), (480, 130, 84), (740, 180, 122), (900, 140, 90), (1070, 150, 100), (1300, 170, 112), (1560, 150, 100))):
        body += war_tent(x, 640, w, h, *canvas[i % 3])
    for x in (205, 612, 985, 1190, 1428):
        body += fire(rng, x, 646, 26, 34)
    # the palisade
    stakes = ''
    for x in range(-6, W + 10, 26):
        top = 640 + rng.uniform(-9, 9)
        stakes += f'M{x},704 V{f(top + 16)} l11,-22 l11,22 V704 Z '
    body += d.path(stakes, '#2a1812') + d.path(rect(0, 672, W, 7) + rect(0, 690, W, 6), '#4a2c1e')
    body += ''.join(f'<circle cx="{f(rng.uniform(0, W))}" cy="{f(rng.uniform(120, 640))}" r="{rng.choice([1.3, 1.8, 2.4])}" fill="#ffb25c" fill-opacity="{rng.uniform(0.35, 0.9):.2f}"/>' for _ in range(80))
    ash = '<path d="M0,300 V262 L70,250 L160,260 L250,246 L380,258 L470,248 L600,260 V300 Z" fill="#33211b"/>'
    spear = ''.join(
        f'<g transform="translate({x} 270) rotate({a})"><path d="M-3,0 V-{n} h6 V0 Z" fill="#4a2c1e"/><path d="M-9,-{n - 2} L0,-{n + 34} L9,-{n - 2} Z" fill="#9c8f88"/>{rag}</g>'
        for x, a, n, rag in ((60, -9, 170, '<path d="M3,-160 l58,8 l-16,12 l12,14 l-20,2 l6,18 l-40,-6 Z" fill="#a52c1b"/>'), (540, 10, 170, '<path d="M-3,-160 l-58,8 l16,12 l-12,14 l20,2 l-6,18 l40,-6 Z" fill="#a52c1b"/>'))
    )
    zero = fire(rng, 118, 266, 30, 40) + fire(rng, 486, 266, 30, 40) + spear + sword(158, 268, 0.9, 12, '#8f8680', '#8a4a22') + sword(446, 268, 0.9, -11, '#8f8680', '#8a4a22') + ash
    mascots = war_tent(300, 340, 430, 260, '#33211b', '#c2571f', torn=True) + fire(rng, 52, 336, 34, 54) + fire(rng, 548, 336, 34, 54) + '<path d="M0,360 V334 L120,326 L300,334 L460,326 L600,334 V360 Z" fill="#33211b"/>'
    return scene(body, defs, zero, mascots, glow('fire', '#ff9a45', 0.7))


# ---------------------------------------------------------------- throne


def floor_tiles(top, dark, cx=W / 2, rows=(0, 26, 62, 112, 182, 280, 420)):
    """a chequered marble floor in perspective from `top` down"""
    out, far = '', 150
    for r, (a, b) in enumerate(zip(rows, rows[1:])):
        for c in range(-9, 9):
            if (r + c) % 2:
                ka, kb = far * (1 + a / 150), far * (1 + b / 150)
                out += f'M{f(cx + c * ka)},{f(top + a)} L{f(cx + (c + 1) * ka)},{f(top + a)} L{f(cx + (c + 1) * kb)},{f(top + b)} L{f(cx + c * kb)},{f(top + b)} Z '
    return d.path(out, dark, ' fill-opacity="0.4"')


def canopy(cx, base, w, h, a, b, gilt):
    """a velvet canopy over a dark doorway: a scalloped valance, curtains tied to the sides"""
    top = base - h
    out = f'<path d="M{f(cx - w * 0.48)},{f(base)} V{f(top + h * 0.12)} H{f(cx + w * 0.48)} V{f(base)} Z" fill="#0c0608"/>'
    for s in (-1, 1):
        for k in range(3):
            x0, x1 = cx + s * w * (0.46 - k * 0.075), cx + s * w * (0.46 - (k + 1) * 0.075)
            out += f'<path d="M{f(x0)},{f(top + h * 0.18)} H{f(x1)} C{f(x1)},{f(top + h * 0.5)} {f(cx + s * w * (0.42 - k * 0.012))},{f(top + h * 0.58)} {f(cx + s * w * (0.41 - k * 0.012))},{f(top + h * 0.64)} C{f(cx + s * w * (0.41 - k * 0.03))},{f(top + h * 0.8)} {f(cx + s * w * (0.42 - k * 0.04))},{f(top + h * 0.9)} {f(cx + s * w * (0.42 - k * 0.045))},{base} H{f(x0)} Z" fill="{b if k % 2 else a}"/>'
        out += f'<rect x="{f(cx + s * w * 0.43 - w * 0.045)}" y="{f(top + h * 0.62)}" width="{f(w * 0.09)}" height="{f(h * 0.035)}" rx="3" fill="{gilt}"/>'
        out += f'<rect x="{f(cx + s * w * 0.48 - 6)}" y="{f(top + h * 0.12)}" width="12" height="{f(h * 0.88)}" fill="{gilt}"/><circle cx="{f(cx + s * w * 0.48)}" cy="{f(top + h * 0.1)}" r="10" fill="{gilt}"/>'
    n, vw = 8, w / 8
    for i in range(n):
        out += f'<path d="M{f(cx - w / 2 + i * vw)},{f(top + h * 0.1)} h{f(vw)} v{f(h * 0.13)} q{f(-vw / 2)},{f(h * 0.1)} {f(-vw)},0 Z" fill="{b if i % 2 else a}"/>'
    out += f'<path d="M{f(cx - w / 2)},{f(top + h * 0.12)} Q{f(cx - w * 0.2)},{f(top + h * 0.08)} {cx},{f(top - h * 0.06)} Q{f(cx + w * 0.2)},{f(top + h * 0.08)} {f(cx + w / 2)},{f(top + h * 0.12)} Z" fill="{b}"/><rect x="{f(cx - w / 2 - 4)}" y="{f(top + h * 0.1)}" width="{f(w + 8)}" height="7" rx="3" fill="{gilt}"/>'
    return out


def throne(rng):
    defs = vgrad('sky', [(0, '#150a0e'), (0.35, '#2a141a'), (0.62, '#4a2427'), (1, '#4a2427')]) + vgrad('fl', [(0, '#4a2527'), (0.3, '#2a1419'), (1, '#170b0f')])
    defs += glow('g', '#f0b98c', 0.4) + vgrad('l', [(0, '#fff3d8'), (0.6, '#f3cf9c'), (1, '#c98a66')]) + vgrad('ca', [(0, '#7a2a34'), (1, '#3a121c')])
    body = sky()
    # dark niches between plain columns, one tall window in the middle – the only light
    step = 200
    for i in range(-1, 9):
        if i != 4:
            body += d.path(m.gothic(i * step - 62, 640, 124, 400, 0.6), '#1b0d12')
    body += '<circle cx="800" cy="400" r="460" fill="url(#g)"/>' + d.path(m.gothic(724, 576, 152, 420, 0.62), '#2a1015') + d.path(m.gothic(734, 566, 132, 400, 0.62), 'url(#l)')
    body += d.path(rect(776, 210, 4, 356) + rect(820, 210, 4, 356) + rect(734, 380, 132, 4), '#2a1015')
    for i in range(-1, 9):
        x = i * step + 100
        body += d.path(rect(x - 20, 150, 40, 500), '#3a1c20') + d.path(rect(x + (8 if x < 800 else -20), 150, 12, 500), '#5a3030')
        body += d.path(rect(x - 27, 618, 54, 34) + rect(x - 27, 150, 54, 18), '#4e2829')
        body += d.line(f'M{x},150 C{x + 6},56 {x + 60},-20 {x + 100},-60 M{x},150 C{x - 6},56 {x - 60},-20 {x - 100},-60', '#5a3030', 0.8, 5)
    body += f'<rect y="634" width="{W}" height="{H - 634}" fill="url(#fl)"/><path d="M736,634 H864 L1120,1000 H480 Z" fill="url(#ca)"/>'
    slab = '<path d="M0,300 V262 H600 V300 Z" fill="#2c161a"/><path d="M0,262 h600 v4 h-600 Z" fill="#7a4a3a"/>'
    zero = plinths('#7a4a3a', '#3a1e22') + slab
    mascots = canopy(300, 336, 400, 290, '#6d2030', '#561826', '#a8764c') + '<path d="M40,360 V334 H560 V360 Z" fill="#2c161a"/><path d="M40,334 h520 v4 h-520 Z" fill="#7a4a3a"/>'
    return scene(body, defs, zero, mascots)


# ---------------------------------------------------------------- moonlit


def iron_lamp(x, y, h, s=1.0):
    """a lantern on a wrought-iron post"""
    top = y - h
    return (
        f'<circle cx="{f(x)}" cy="{f(top)}" r="{f(62 * s)}" fill="url(#lamp)"/>' + d.path(rect(x - 2.6 * s, top + 14 * s, 5.2 * s, h - 14 * s) + rect(x - 10 * s, y - 8 * s, 20 * s, 8 * s), '#0c0a1a')
        + d.path(f'M{f(x - 11 * s)},{f(top - 12 * s)} h{f(22 * s)} l{f(-4 * s)},{f(26 * s)} h{f(-14 * s)} Z', '#ffd694') + d.path(f'M{f(x - 15 * s)},{f(top - 12 * s)} L{f(x)},{f(top - 30 * s)} L{f(x + 15 * s)},{f(top - 12 * s)} Z ' + rect(x - 9 * s, top + 13 * s, 18 * s, 5 * s) + rect(x - 1.2 * s, top - 12 * s, 2.4 * s, 26 * s), '#0c0a1a')
    )


def iron_fence(x0, x1, base, h, gap=17):
    bars = ''.join(rect(x, base - h, 3.4, h) + f'M{f(x + 1.7)},{f(base - h - 13)} l5,11 l-5,5 l-5,-5 Z ' for x in range(x0, x1, gap))
    return bars + rect(x0, base - h + 9, x1 - x0, 4) + rect(x0, base - 13, x1 - x0, 4)


def moonlit(rng):
    defs = vgrad('sky', [(0, '#0a0922'), (0.25, '#1f1b48'), (0.45, '#4b3f86'), (0.62, '#9484bb'), (1, '#9484bb')]) + vgrad('court', [(0, '#4a4180'), (0.25, '#2a2450'), (1, '#0f0d1f')])
    defs += d.rgrad('g', 800, 300, 700, [(0, '#e8ddff', 0.7), (0.35, '#b9a4ea', 0.3), (1, '#7c68c4', 0)]) + d.rgrad('mo', 740, 230, 300, [(0, '#fffdf6', 1), (0.6, '#eee4fb', 1), (1, '#c6b5e8', 1)]) + glow('lamp', '#ffb45c', 0.7) + vgrad('tw', [(0, '#262050'), (1, '#1a1638')])
    body = sky() + ''.join(f'<circle cx="{f(rng.uniform(0, W))}" cy="{f(rng.uniform(0, 380))}" r="{rng.choice([0.9, 1.2, 1.8])}" fill="#f4eeff" fill-opacity="{rng.uniform(0.3, 0.9):.2f}"/>' for _ in range(150))
    body += f'<rect width="{W}" height="700" fill="url(#g)"/><circle cx="800" cy="300" r="190" fill="url(#mo)"/>' + ''.join(f'<circle cx="{x}" cy="{y}" r="{r}" fill="#b9a6e0" fill-opacity="0.35"/>' for x, y, r in ((730, 260, 34), (850, 220, 22), (880, 350, 40), (760, 390, 20), (690, 340, 14), (820, 300, 12)))
    # the castle around the court
    walls, roofs, spots = '', '', []
    for x, w, h, roof in ((60, 62, 330, 130), (200, 44, 250, 100), (330, 56, 380, 150), (470, 40, 260, 96), (640, 34, 190, 80), (960, 34, 190, 80), (1130, 40, 270, 96), (1270, 56, 400, 150), (1400, 44, 256, 100), (1540, 62, 340, 130)):
        a, b = m.spire(x, 640, w, h, roof)
        walls += a
        roofs += b
        spots += [(x - 3.5, 640 - h + k) for k in range(56, int(h) - 90, 62)]
    walls += rect(-10, 500, 660, 150) + merlons(-10, 500, 660, 18, 13, 18) + rect(950, 500, 660, 150) + merlons(950, 500, 660, 18, 13, 18)
    walls += rect(620, 540, 360, 110) + merlons(620, 540, 360, 15, 11, 15)
    body += d.path(walls, 'url(#tw)') + d.path(roofs, '#120f28') + d.line(''.join(f'M{x},500 h{w} ' for x, w in ((-10, 660), (950, 660))), '#cdbef0', 0.35, 2)
    spots += [(x, 560) for x in (24, 118, 260, 394, 540, 1050, 1196, 1332, 1462, 1572)]
    body += d.lights(spots, 'lamp', '#ffcf8a', 19, 7, 15)
    body += d.path(m.gothic(752, 648, 96, 96, 0.5), '#0c0a1a') + d.path(m.gothic(766, 648, 68, 78, 0.5), '#ffb763', ' fill-opacity="0.55"') + d.line('M783,560 V648 M800,556 V648 M817,560 V648 M760,600 h80 M760,624 h80', '#0c0a1a', 0.9, 3)
    body += ''.join(d.path(m.bat(x, y, s, lift), '#1a1538') for x, y, s, lift in ((640, 180, 0.7, 10), (700, 140, 0.5, -2), (960, 200, 0.62, 6), (1030, 150, 0.44, 14), (560, 230, 0.44, 4)))
    body += f'<rect y="640" width="{W}" height="{H - 640}" fill="url(#court)"/>' + floor_tiles(644, '#0d0b1c')
    for i, (x0, x1) in enumerate(((60, 330), (330, 640), (960, 1270), (1270, 1540))):  # strings of pennants between the towers
        n = 9
        y0, sag = 452, 62
        pt = lambda t: (x0 + (x1 - x0) * t, y0 + sag * 4 * t * (1 - t))  # noqa: E731, B023
        body += d.line('M' + ' L'.join(f'{f(px)},{f(py)}' for px, py in (pt(k / 16) for k in range(17))), '#0c0a1a', 1, 2)
        for k in range(n):
            (ax, ay), (bx, by) = pt((k + 0.15) / n), pt((k + 0.85) / n)
            body += f'<path d="M{f(ax)},{f(ay)} L{f(bx)},{f(by)} L{f((ax + bx) / 2)},{f((ay + by) / 2 + 27)} Z" fill="{("#b23a63", "#b9b4ee", "#4b3f9a")[(k + i) % 3]}"/>'
    for x in (30, 230, 430, 640, 960, 1170, 1370, 1570):
        body += iron_lamp(x, 700, 104)
    body += d.path(iron_fence(0, W, 706, 52), '#0c0a1a')
    turf = '<path d="M0,300 V262 Q150,246 300,254 T600,258 V300 Z" fill="#262048"/>'
    zero = f'<g>{d.path(m.bare_tree(rng, 60, 266, 400, 0.1, 5) + m.bare_tree(rng, 546, 266, 360, -0.12, 5), "#0f0c20")}</g>' + d.path(iron_fence(0, 600, 262, 34, 20), '#0f0c20') + plinths('#8f82c4', '#332c5c') + d.path(m.raven(150, 200, 0.9), '#0a0818') + turf
    mascots = canopy(300, 336, 390, 280, '#4b3f9a', '#332a70', '#cfc9f5') + iron_lamp(48, 338, 150) + iron_lamp(552, 338, 150) + '<path d="M0,360 V334 Q160,322 300,330 T600,330 V360 Z" fill="#262048"/>'
    return scene(body, defs, zero, mascots, glow('lamp', '#ffb45c', 0.7))


# ---------------------------------------------------------------- wildwood


def paper_lamp(x, y, r=9):
    return f'<circle cx="{f(x)}" cy="{f(y)}" r="{f(r * 3.4)}" fill="url(#lamp)"/><ellipse cx="{f(x)}" cy="{f(y)}" rx="{f(r * 0.8)}" ry="{f(r)}" fill="#ffe9a0"/><path d="M{f(x - r * 0.5)},{f(y - r - 2)} h{f(r)} v3 h{f(-r)} Z" fill="#4a3a1c"/>'


def menhir(x, base, w, h, lean=0.0):
    """a standing stone with moss on its head and a carved spiral"""
    t = h * lean
    d0 = f'M{f(x - w / 2)},{f(base)} L{f(x - w * 0.46 + t * 0.6)},{f(base - h * 0.62)} Q{f(x - w * 0.42 + t)},{f(base - h * 0.96)} {f(x - w * 0.06 + t)},{f(base - h)} Q{f(x + w * 0.36 + t)},{f(base - h * 0.98)} {f(x + w * 0.42 + t * 0.7)},{f(base - h * 0.6)} L{f(x + w / 2)},{f(base)} Z'
    moss = f'M{f(x - w * 0.43 + t * 0.9)},{f(base - h * 0.76)} Q{f(x - w * 0.36 + t)},{f(base - h * 0.98)} {f(x - w * 0.06 + t)},{f(base - h * 1.01)} Q{f(x + w * 0.32 + t)},{f(base - h)} {f(x + w * 0.42 + t)},{f(base - h * 0.72)} Q{f(x + w * 0.2 + t)},{f(base - h * 0.86)} {f(x + w * 0.04 + t)},{f(base - h * 0.76)} T{f(x - w * 0.43 + t * 0.9)},{f(base - h * 0.76)} Z'
    cx, cy, r = x + t * 0.5, base - h * 0.42, w * 0.2
    spiral = f'M{f(cx)},{f(cy)} q{f(r * 0.5)},{f(-r * 0.6)} {f(r * 0.7)},{f(r * 0.1)} q0,{f(r * 0.8)} {f(-r * 0.8)},{f(r * 0.7)} q{f(-r)},{f(-r * 0.2)} {f(-r * 0.8)},{f(-r)} q{f(r * 0.3)},{f(-r)} {f(r * 1.3)},{f(-r * 0.8)}'
    return f'<path d="{d0}" fill="#6f7a56"/><path d="M{f(x + t * 0.8)},{f(base - h)} Q{f(x + w * 0.36 + t)},{f(base - h * 0.98)} {f(x + w * 0.42 + t * 0.7)},{f(base - h * 0.6)} L{f(x + w / 2)},{f(base)} H{f(x + w * 0.12)} Z" fill="#46543a"/><path d="{moss}" fill="#7f9a3c"/><path d="{spiral}" fill="none" stroke="#d9d98a" stroke-opacity="0.75" stroke-width="{f(max(1.6, w * 0.05))}" stroke-linecap="round"/>'


def leaf_tent(cx, base, w, h, a, b):
    """a round tent of the wood: a domed roof with leaf-shaped edge, a doorway full of light"""
    wall = base - h * 0.44
    out = cloth_panel(cx - w * 0.42, cx + w * 0.42, wall, base, 8, a, b)
    out += f'<path d="{m.gothic(cx - w * 0.13, base, w * 0.26, h * 0.4, 0.45)}" fill="#141c0e"/><path d="{m.gothic(cx - w * 0.08, base, w * 0.16, h * 0.3, 0.45)}" fill="#ffdf8a" fill-opacity="0.55"/>'
    n, e = 8, w * 0.52
    for i in range(n):
        xa, xb = cx - e + 2 * e * i / n, cx - e + 2 * e * (i + 1) / n
        out += f'<path d="M{f(cx)},{f(base - h)} C{f(cx + (xa - cx) * 0.6)},{f(base - h * 0.92)} {f(xa)},{f(base - h * 0.66)} {f(xa)},{f(wall)} L{f((xa + xb) / 2)},{f(wall + h * 0.1)} L{f(xb)},{f(wall)} C{f(xb)},{f(base - h * 0.66)} {f(cx + (xb - cx) * 0.6)},{f(base - h * 0.92)} {f(cx)},{f(base - h)} Z" fill="{b if i % 2 else a}"/>'
    return out


def wildwood(rng):
    defs = vgrad('sky', [(0, '#0c180e'), (0.22, '#27432a'), (0.42, '#6f8b48'), (0.58, '#d3cd80'), (1, '#e8dea0')]) + vgrad('turf', [(0, '#8a9a48'), (0.2, '#4d6a32'), (1, '#131d11')]) + glow('g', '#fff3b0', 0.75) + glow('lamp', '#ffe07a', 0.75)
    defs += vgrad('t1', [(0, '#5f7f44'), (1, '#b3b468')]) + vgrad('t2', [(0, '#1f3a22'), (1, '#4c6a35')])
    body = sky() + '<circle cx="800" cy="420" r="560" fill="url(#g)"/>'
    far = ''.join(m.trunk(rng, x, 640, rng.uniform(16, 28), -20, rng.uniform(-0.03, 0.03), 0.5) for x in (60, 150, 250, 340, 450, 540, 640, 720, 880, 960, 1060, 1150, 1260, 1350, 1450, 1540))
    near = ''.join(m.trunk(rng, x, 660, w, -20, rng.uniform(-0.03, 0.03), 0.7) for x, w in ((20, 74), (200, 46), (420, 34), (1180, 34), (1400, 46), (1580, 74)))
    # the ruin of the castle in the light
    ruin = f'M560,640 V470 l14,-16 l12,10 l16,-26 l20,12 l14,-10 V640 Z M960,640 V430 l12,-20 l14,12 l16,-30 l18,14 l16,-8 l12,24 V640 Z M636,640 V540 h70 v-40 l20,-26 L800,430 L874,474 l20,26 v40 h70 V640 Z '
    body += d.path(far, 'url(#t1)') + d.path(ruin + m.gothic(752, 640, 96, 150, 0.5), '#5d6d3e', ' fill-rule="evenodd"') + d.path(near, 'url(#t2)')
    crowns = ''.join(m.crown(rng, x, y, r) for x, y, r in ((rng.uniform(-40, W + 40), rng.uniform(-60, 110), rng.uniform(80, 140)) for _ in range(30)))
    crowns += ''.join(m.crown(rng, x, y, r) for x, y, r in ((60, 200, 110), (240, 170, 84), (1540, 200, 110), (1370, 170, 84), (440, 140, 74), (1170, 140, 74)))
    # its own dice, so the rest of the scene stays: no trunk starts at the straight edge of the canopy
    edge = random.Random(17)
    crowns += ''.join(m.crown(edge, x, 96, edge.uniform(46, 70)) for x in range(-20, W + 60, 60))
    body += d.path(crowns + rect(-10, -10, W + 20, 110), '#152a18') + d.path(''.join(m.ivy(rng, x, 150 + rng.uniform(0, 60), n) for x, n in ((90, 190), (170, 120), (300, 130), (470, 90), (1120, 100), (1290, 130), (1430, 120), (1500, 190))), '#2f4f28')
    for x0, x1, y in ((-20, 420, 330), (420, 800, 300), (800, 1180, 300), (1180, 1620, 330)):
        sag = 40
        body += f'<path d="M{x0},{y} Q{(x0 + x1) / 2},{y + sag * 2} {x1},{y}" fill="none" stroke="#1c2a14" stroke-width="2.4"/>'
        for k in range(1, 7):
            t = k / 7
            body += paper_lamp(x0 + (x1 - x0) * t, y + sag * 4 * t * (1 - t) + 12)
    body += ground(636, 'turf', 5, rng)
    cloth = [('#6b7a2e', '#d8cf8a'), ('#a5562c', '#ecd9a0'), ('#2f5a3a', '#b9c27a')]
    for i, (x, w, h) in enumerate(((120, 190, 150), (330, 150, 118), (540, 130, 100), (1060, 130, 100), (1270, 150, 118), (1480, 190, 150))):
        body += leaf_tent(x, 654, w, h, *cloth[i % 3])
    for x, w, h, k in ((676, 34, 74, 0.05), (742, 40, 96, 0), (858, 40, 96, 0), (924, 34, 74, -0.05), (226, 30, 62, 0.04), (436, 28, 56, -0.05), (1164, 28, 56, 0.05), (1374, 30, 62, -0.04)):
        body += menhir(x, 672, w, h, k)
    deer, horn = m.stag(1010, 676, 0.62, -1)
    body += d.path(deer, '#2b2415') + d.line(horn, '#2b2415', 1, 3)
    body += d.path(''.join(m.fern(rng, x, 690 + rng.uniform(-6, 10), rng.uniform(36, 70), rng.choice([-1, -0.6, 0.6, 1])) for x in range(-10, W + 20, 34)), '#25421f')
    body += ''.join(m.mushroom(x, 700, s) for x, s in ((186, 0.7), (212, 0.5), (610, 0.6), (996, 0.55), (1340, 0.7), (1362, 0.5)))
    turf = '<path d="M0,300 V262 Q150,240 300,252 T600,256 V300 Z" fill="#33491f"/>'
    ferns = d.path(''.join(m.fern(rng, x, 268, h, k) for x, h, k in ((22, 110, 1), (60, 80, -0.6), (182, 60, 0.6), (420, 60, -0.6), (540, 80, 0.6), (580, 110, -1))), '#2b4a22')
    zero = plinths('#7d9a3c', '#3c4a31') + ferns + turf + m.mushroom(196, 262, 1.0) + m.mushroom(222, 264, 0.7, '#e8a24a') + m.mushroom(406, 262, 0.9, '#e8a24a')
    mascots = leaf_tent(300, 338, 410, 290, '#6b7a2e', '#d8cf8a') + ''.join(paper_lamp(300 + s * x, y, 11) for s in (-1, 1) for x, y in ((250, 150), (262, 220))) + '<path d="M0,360 V334 Q160,320 300,330 T600,330 V360 Z" fill="#33491f"/>'
    return scene(body, defs, zero, mascots, glow('lamp', '#ffe07a', 0.75))


# ---------------------------------------------------------------- mist


def mist(rng):
    fog = '#c3c8cb'
    defs = vgrad('sky', [(0, '#111418'), (0.28, '#23282e'), (0.5, '#4a525a'), (0.62, '#7d858b'), (1, '#7d858b')]) + d.rgrad('g', 800, 330, 520, [(0, '#f6f1e4', 0.42), (0.5, '#e5e1d6', 0.12), (1, '#e5e1d6', 0)])
    defs += vgrad('a', [(0, fog, 0), (1, fog, 0.4)]) + vgrad('gr', [(0, '#2b3036'), (0.3, '#1e2227'), (1, '#121417')]) + glow('w', '#ffcf94', 0.5)
    body = sky() + f'<rect width="{W}" height="700" fill="url(#g)"/><circle cx="800" cy="330" r="130" fill="#ebe6d8" fill-opacity="0.85"/>'
    for y, amp, color in ((450, 60, '#717a81'), (520, 44, '#5c656c')):
        body += d.path(smooth([(x, y + amp * 0.5 * math.sin(x / 210 + y) + rng.uniform(-6, 6)) for x in range(-40, W + 101, 70)]) + f' V700 H-40 Z', color)
    body += '<rect y="430" width="1600" height="190" fill="url(#a)"/>'
    hill = smooth([(x, 640 - m.mound(x, 800, 214, 160, 118)) for x in range(200, 1401, 30)])
    walls, spots = m.keep(800, 528, 0.8)
    body += d.path(walls, '#272b31') + d.path(hill + ' V700 H200 Z', '#2b3036') + d.lights(spots, 'w', '#f6d6a6', 13, 5, 11)
    trees = ''.join(pine(rng, x, 664, h) for x, h in ((-10, 250), (70, 190), (150, 230), (236, 150), (318, 110), (1290, 120), (1370, 160), (1452, 220), (1530, 180), (1606, 260)))
    body += d.path(trees, '#15181c') + ground(642, 'gr', 5, rng)
    turf = '<path d="M0,300 V262 Q150,250 300,256 T600,260 V300 Z" fill="#1e2227"/>'
    zero = d.path(pine(rng, 28, 268, 170) + pine(rng, 572, 268, 200), '#15181c') + plinths('#7f868b', '#353b41') + turf
    mascots = canopy(300, 336, 390, 280, '#4a3034', '#38262a', '#a59d8a') + '<path d="M0,360 V334 Q160,324 300,331 T600,331 V360 Z" fill="#1e2227"/>'
    return scene(body, defs, zero, mascots)


SCENES = {'fjord': (fjord, 3), 'oasis': (oasis, 5), 'jade': (jade, 8), 'siege': (siege, 4), 'throne': (throne, 6), 'moonlit': (moonlit, 9), 'wildwood': (wildwood, 12), 'mist': (mist, 15)}


def main():
    for name in sys.argv[1:] or SCENES:
        draw, seed = SCENES[name]
        out = ROOT / 'frontend' / 'public' / 'img' / 'designs' / name / 'hall'
        out.mkdir(parents=True, exist_ok=True)
        for file, doc in draw(random.Random(seed)).items():
            (out / file).write_text(doc, encoding='utf-8', newline='\n')
            print(f'{name}/hall/{file}  {len(doc) / 1024:.1f} kB')


if __name__ == '__main__':
    main()

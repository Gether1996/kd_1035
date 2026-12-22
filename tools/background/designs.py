"""Artwork of the switchable website designs (docs/dizajny.md) – the same layers as the default design has.

Outputs (into frontend/public/img/designs/<id>/):
  hero/{sky,clouds,far,mid,castle,near}.svg   parallax layers, 2560x1440 viewBox
  preview.jpg                                 the card on /dizajn (for the default design too)
  scenery/{far,near}.svg                      quiet landscape behind every page, 2560x720 viewBox

The designs from throne on are drawn in medieval.py. The default design (dusk) stays in generate.py → img/hero, img/scenery. The page colours of a design live in
frontend/src/designs.scss; the scenery's near layer ends in its --bg-raised, where the footer starts.

Run from the repo root:
  docker run --rm -v "$PWD:/work" --entrypoint python kd1035-artgen tools/background/designs.py [fjord …] [--preview]
"""

import argparse
import math
import random
import re

from generate import (
    CACHE, CX, H, NH, NW, PUBLIC, W, cloud, cone, close_down, close_night, f, merlons, nsvg, pine, poly, rect, rgrad, ridge,
    smooth, svg, vgrad, window,
)

TOWER_X = 2150  # the landmark of the quiet landscape: outside the text column, in the crop of phones (app.scss)


def path(d, fill, extra=''):
    return f'<path d="{d}" fill="{fill}"{extra}/>'


def line(d, color, opacity, width):
    return (
        f'<path d="{d}" fill="none" stroke="{color}" stroke-opacity="{opacity}" stroke-width="{width}" '
        'stroke-linejoin="round" stroke-linecap="round"/>'
    )


def edge(d, color, opacity):
    """Back-lit edge: soft halo + crisp line."""
    return line(d, color, round(opacity * 0.3, 3), 7) + line(d, color, opacity, 2)


def spot(gid, color, opacity):
    return (
        f'<radialGradient id="{gid}"><stop offset="0" stop-color="{color}" stop-opacity="{opacity}"/>'
        f'<stop offset="1" stop-color="{color}" stop-opacity="0"/></radialGradient>'
    )


def lights(points, gid, color, r=22, w=7, h=15):
    glow = ''.join(f'<circle cx="{f(x + w / 2)}" cy="{f(y + h / 2)}" r="{r}" fill="url(#{gid})"/>' for x, y in points)
    return path(''.join(window(x, y, w, h) for x, y in points), color) + glow


def stars(rng, n, bottom, color, skip=lambda x, y: False):
    out = []
    for _ in range(n):
        x, y = rng.uniform(0, W), bottom * rng.random() ** 1.6
        if skip(x, y):
            continue
        a = max(0.0, rng.uniform(0.3, 0.9) * (1 - y / bottom))
        out.append(f'<circle cx="{f(x)}" cy="{f(y)}" r="{rng.choice([0.8, 1, 1.2, 1.5, 2.1])}" fill="{color}" fill-opacity="{a:.2f}"/>')
    return ''.join(out)


def flag(px, py, pole, color, length=36):
    """Pennant on a pole standing on (px, py)."""
    return (
        f'<path d="M{f(px)},{f(py)} V{f(py - 34)}" stroke="{pole}" stroke-width="3"/>'
        f'<path d="M{f(px)},{f(py - 34)} Q{f(px + length / 2)},{f(py - 33)} {f(px + length)},{f(py - 25)} '
        f'Q{f(px + length / 2)},{f(py - 21)} {f(px)},{f(py - 17)} Z" fill="{color}"/>'
    )


# =============================================================== fjord – northern night, aurora, a stave hall

SNOW = '#c9dde6'


def alp(rng, x, top, base, half):
    """One snowy mountain: (silhouette, shaded side). The ridge falls in steps, the lit side stays the silhouette."""
    n = 7
    left = [(x - half * (i / n) ** 1.05 + rng.uniform(-9, 9), top + (base - top) * (i / n) + rng.uniform(-14, 14)) for i in range(1, n + 1)]
    right = [(x + half * (i / n) ** 1.05 + rng.uniform(-9, 9), top + (base - top) * (i / n) + rng.uniform(-14, 14)) for i in range(1, n + 1)]
    spine = [(x + rng.uniform(-1, 1) * half * 0.12 + half * 0.1 * (i / n), top + (base - top) * (i / n)) for i in range(1, n + 1)]
    outline = poly(list(reversed(left)) + [(x, top)] + right) + 'Z'
    shade = poly([(x, top)] + right + list(reversed(spine))) + 'Z'
    return outline, shade


def fjord_sky(rng):
    defs = vgrad('s', 0, H, [(0, '#050d16'), (0.3, '#0a2130'), (0.5, '#14404d'), (0.62, '#3d7476'), (0.7, '#8fb5a8'), (1, '#b9cdbd')])
    defs += rgrad('g', CX, 960, 1100, [(0, '#dcefd9', 0.55), (0.4, '#8ccbb4', 0.2), (1, '#8ccbb4', 0)], sy=0.35)
    return svg(f'<rect width="{W}" height="{H}" fill="url(#s)"/><rect width="{W}" height="{H}" fill="url(#g)"/>' + stars(rng, 300, 780, '#e8f6ff'), defs)


def fjord_aurora(rng):
    """Curtains of light made of slanted rays – they drift with the clouds layer of the hero."""
    defs, body = '', ''
    specs = [('#58e0a8', '#3aa98f', 470, 250, 0.0, 0.62), ('#7ee7c4', '#5a6fd0', 330, 190, 1.9, 0.4), ('#4fd0a0', '#7a5bc0', 610, 170, 3.4, 0.34)]
    for i, (low, high, y0, tall, phase, alpha) in enumerate(specs):
        defs += (
            f'<linearGradient id="a{i}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="{high}" stop-opacity="0"/>'
            f'<stop offset=".55" stop-color="{high}" stop-opacity=".28"/><stop offset=".93" stop-color="{low}" stop-opacity=".9"/>'
            f'<stop offset="1" stop-color="{low}" stop-opacity="0"/></linearGradient>'
        )

        def curve(x):
            return y0 + 74 * math.sin(x / 330 + phase) + 34 * math.sin(x / 131 + phase * 2)

        step, x = 26, -120
        while x < W + 120:
            y, y2 = curve(x), curve(x + step)
            fold = 0.55 + 0.45 * math.sin(x / 97 + phase * 3)
            h = tall * (0.55 + 0.6 * fold) * rng.uniform(0.82, 1.15)
            a = alpha * (0.35 + 0.65 * fold) * rng.uniform(0.75, 1) * math.sin(math.pi * min(1, max(0, (x + 120) / (W + 240)))) ** 0.6
            lean = 26
            body += (
                f'<path d="M{f(x)},{f(y)} L{f(x + lean)},{f(y - h)} L{f(x + step + lean + 1)},{f(y2 - h)} L{f(x + step + 1)},{f(y2)} Z" '
                f'fill="url(#a{i})" fill-opacity="{a:.2f}"/>'
            )
            x += step
    return svg(body, defs)


def fjord_far(rng):
    # tall at the sides, low in the middle: the valley opens on the light behind the hall
    spec = [(-40, 520, 330), (250, 590, 300), (560, 640, 290), (820, 742, 230), (1040, 806, 170), (1250, 838, 150), (1500, 812, 170),
            (1720, 730, 240), (1990, 604, 300), (2290, 560, 320), (2570, 510, 330)]
    order = sorted(spec, key=lambda s: s[1], reverse=True)
    lit, body = '', ''
    for x, top, half in order:
        o, s = alp(rng, x, top, 1010, half)
        body += path(o, 'url(#m)') + path(s, '#1f4453', ' fill-opacity="0.72"')
        lit += o
    defs = vgrad('m', 500, 1010, [(0, SNOW), (0.35, '#8fb0bd'), (1, '#44707b')])
    haze = f'<rect y="820" width="{W}" height="220" fill="url(#h)"/>'
    defs += vgrad('h', 820, 1040, [(0, '#9cc4b8', 0), (1, '#9cc4b8', 0.45)])
    return svg(body + haze + f'<rect y="1008" width="{W}" height="440" fill="#5b8a8c"/>', defs)


def fjord_mid(rng):
    """Cliffs on both sides and the water between them."""
    defs = vgrad('w', 965, H, [(0, '#7eaaa6'), (0.12, '#3f7078'), (0.45, '#17353f'), (1, '#0b1c25')])
    defs += vgrad('c', 640, 1100, [(0, '#2c5361'), (1, '#122b37')])
    body = f'<rect x="-60" y="966" width="{W + 120}" height="{H}" fill="url(#w)"/>'
    for _ in range(90):
        y = 972 + 330 * rng.random() ** 1.7
        t = (y - 972) / 330
        x = CX + rng.gauss(0, 330 + 460 * t)
        body += f'<rect x="{f(x)}" y="{f(y)}" width="{f(rng.uniform(26, 120) * (0.6 + t))}" height="{f(1.4 + 2.4 * t)}" rx="1.5" fill="#dff2e2" fill-opacity="{0.42 * (1 - t) + 0.05:.2f}"/>'
    left = [(-60, 660), (70, 640), (150, 700), (240, 690), (330, 770), (430, 782), (520, 858), (640, 872), (740, 930), (860, 948), (940, 990)]
    right = [(W + 60, 640), (W - 60, 650), (W - 170, 720), (W - 260, 716), (W - 350, 800), (W - 470, 812), (W - 560, 880), (W - 700, 900), (W - 800, 956), (W - 900, 990)]
    for pts, x_out in ((left, -60), (right, W + 60)):
        pts = [(x, y + rng.uniform(-7, 7)) for x, y in pts]
        d = poly(pts)
        body += path(f'{d} L{x_out},1010 Z', 'url(#c)') + line(d, SNOW, 0.5, 3)
        # snow lying on the ledges
        for (x, y), (x2, y2) in zip(pts, pts[1:]):
            if rng.random() < 0.7:
                mx = (x + x2) / 2
                body += path(f'M{f(x)},{f(y)} L{f(x2)},{f(y2)} L{f(mx + rng.uniform(-14, 14))},{f((y + y2) / 2 + rng.uniform(26, 62))} Z', SNOW, ' fill-opacity="0.16"')
    return svg(body, defs)


WOOD, WOOD_LIT = '#0d1d27', '#17303c'


def gable(x, y, w, h, over=10):
    """Steep roof with crossed beams at the top (the dragon-head beams of a stave hall)."""
    roof = f'M{f(x - over)},{f(y)} L{f(x + w / 2)},{f(y - h)} L{f(x + w + over)},{f(y)} Z'
    cx, top = x + w / 2, y - h
    beams = f'M{f(cx - 1.5)},{f(top + 8)} l-13,-24 l5,-1 l11,20 Z M{f(cx + 1.5)},{f(top + 8)} l13,-24 l-5,-1 l-11,20 Z'
    return roof + beams


def longship(x, y, s=1.0):
    def p(dx, dy):
        return f'{f(x + dx * s)},{f(y + dy * s)}'

    hull = f'M{p(-120, -34)} C{p(-112, -6)} {p(-84, 10)} {p(-40, 12)} H{f(x + 40 * s)} C{p(84, 10)} {p(112, -6)} {p(122, -44)} C{p(128, -62)} {p(112, -64)} {p(110, -52)} C{p(108, -20)} {p(80, -12)} {p(40, -10)} H{f(x - 40 * s)} C{p(-84, -12)} {p(-106, -20)} {p(-120, -34)} Z'
    sail = f'M{p(-52, -136)} Q{p(0, -128)} {p(52, -136)} Q{p(66, -88)} {p(48, -36)} Q{p(0, -24)} {p(-48, -36)} Q{p(-62, -88)} {p(-52, -136)} Z'
    stripes = ''.join(
        f'M{p(-52 + i * 26, -136)} Q{p(-46 + i * 24 - 6, -88)} {p(-48 + i * 24, -36)} L{p(-36 + i * 24, -33)} Q{p(-32 + i * 24, -88)} {p(-39 + i * 26, -134)} Z'
        for i in range(4)
    )
    shields = ''.join(f'<circle cx="{f(x + (-72 + i * 24) * s)}" cy="{f(y - 9 * s)}" r="{f(8 * s)}" fill="{"#b5533a" if i % 2 else "#c2cfd2"}"/>' for i in range(7))
    return (
        f'<path d="M{p(0, 0)} V{f(y - 152 * s)}" stroke="{WOOD}" stroke-width="{f(5 * s)}"/>'
        + path(sail, '#b9c6c6') + path(stripes, '#a04a36') + path(hull, WOOD) + shields
        + path(f'M{p(-110, 14)} H{f(x + 110 * s)} L{p(70, 34)} H{f(x - 70 * s)} Z', WOOD, ' fill-opacity="0.35"')
    )


def fjord_hall(rng):
    g = 905
    rock = [(CX - 560, 1012), (CX - 470, 986), (CX - 400, 950), (CX - 318, 934), (CX - 268, g + 6), (CX - 120, g), (CX + 130, g), (CX + 270, g + 8),
            (CX + 330, 940), (CX + 424, 958), (CX + 500, 992), (CX + 600, 1012)]
    rock_d = poly(rock)
    # the hall: three roofs stacked like a stave church, side aisles, a watchtower and a palisade
    hall = (
        rect(CX - 150, g - 62, 300, 72) + f'M{f(CX - 178)},{g - 58} L{f(CX - 112)},{g - 122} H{f(CX + 112)} L{f(CX + 178)},{g - 58} Z'
        + rect(CX - 100, g - 156, 200, 40) + f'M{f(CX - 124)},{g - 150} L{f(CX - 70)},{g - 208} H{f(CX + 70)} L{f(CX + 124)},{g - 150} Z'
        + rect(CX - 52, g - 240, 104, 40) + gable(CX - 52, g - 234, 104, 92, 14)
        + rect(CX - 17, g - 330, 34, 34) + gable(CX - 17, g - 326, 34, 70, 9)
    )
    porch = rect(CX - 34, g - 60, 68, 66) + gable(CX - 34, g - 56, 68, 62, 12)
    tower = rect(CX + 232, g - 150, 44, 160) + rect(CX + 224, g - 164, 60, 16) + gable(CX + 226, g - 176, 56, 48, 8) + rect(CX + 230, g - 180, 6, 20) + rect(CX + 272, g - 180, 6, 20)
    house = rect(CX - 262, g - 34, 84, 46) + gable(CX - 262, g - 30, 84, 58, 8)
    stakes = ''.join(
        f'M{f(x)},{g + 14} V{f(g - 20 - h)} l5,-10 l5,10 V{g + 14} Z'
        for x, h in ((CX - 330 + i * 11, rng.uniform(0, 7)) for i in range(60)) if abs(x - CX) > 46
    )
    snow = (
        f'M{f(CX - 178)},{g - 58} L{f(CX - 112)},{g - 122} H{f(CX + 112)} L{f(CX + 128)},{g - 106} H{f(CX - 104)} L{f(CX - 158)},{g - 56} Z '
        f'M{f(CX - 124)},{g - 150} L{f(CX - 70)},{g - 208} H{f(CX + 70)} L{f(CX + 84)},{g - 193} H{f(CX - 62)} L{f(CX - 106)},{g - 149} Z '
        f'M{f(CX - 66)},{g - 234} L{f(CX)},{g - 326} L{f(CX + 10)},{g - 312} L{f(CX - 48)},{g - 234} Z '
        f'M{f(CX - 270)},{g - 30} L{f(CX - 220)},{g - 88} L{f(CX - 212)},{g - 78} L{f(CX - 254)},{g - 30} Z'
    )
    spots = [(CX - 126, g - 40), (CX - 92, g - 40), (CX + 84, g - 40), (CX + 118, g - 40), (CX - 72, g - 144), (CX - 24, g - 144), (CX + 18, g - 144), (CX + 66, g - 144),
             (CX - 4, g - 222), (CX + 250, g - 128), (CX - 224, g - 18)]
    defs = spot('w', '#ffb45c', 0.6) + rgrad('door', CX, g - 20, 150, [(0, '#ffb45c', 0.55), (1, '#ffb45c', 0)])
    defs += vgrad('r', 900, 1020, [(0, '#24434f'), (1, '#0f232d')]) + vgrad('df', g - 46, g + 6, [(0, '#ffdf9c'), (1, '#ef8c3a')])
    defs += rgrad('aura', CX, g - 120, 520, [(0, '#cdeedd', 0.28), (1, '#cdeedd', 0)], sy=0.6)
    door = f'M{f(CX - 15)},{g + 6} V{g - 30} A15,15 0 0 1 {f(CX + 15)},{g - 30} V{g + 6} Z'
    # the light of the door on the water
    mirror = ''.join(
        f'<rect x="{f(CX - w / 2 + rng.uniform(-9, 9))}" y="{f(1022 + i * 13)}" width="{f(w)}" height="3.4" rx="1.7" fill="#ffc27a" fill-opacity="{0.5 - i * 0.042:.2f}"/>'
        for i, w in enumerate([64, 40, 78, 34, 58, 86, 30, 50, 26, 38])
    )
    body = (
        f'<ellipse cx="{CX}" cy="{g - 120}" rx="520" ry="312" fill="url(#aura)"/>'
        + path(tower + house, WOOD) + path(hall, WOOD) + path(porch, WOOD_LIT) + path(snow, SNOW, ' fill-opacity="0.72"')
        + flag(CX + 254, g - 226, WOOD, '#b5533a', 40) + path(stakes, '#0b1922')
        + path(f'{rock_d} Z', 'url(#r)') + line(rock_d, SNOW, 0.75, 5)
        + f'<circle cx="{CX}" cy="{g - 20}" r="150" fill="url(#door)"/>' + path(door, 'url(#df)')
        + lights(spots, 'w', '#ffc878') + mirror
        + longship(CX - 560, 1128, 1.05) + longship(CX + 690, 1062, 0.62)
    )
    return svg(body, defs)


def fjord_near(rng):
    def ground(x):
        t = min(1.0, max(0.0, (abs(x - CX) - 330) / (CX - 330)))
        s = t * t * (3 - 2 * t)
        return 1362 - (330 if x < CX else 290) * s

    pts = [(x, ground(x) + rng.uniform(-10, 10)) for x in range(-60, W + 121, 120)]
    d = smooth(pts)
    trees, snow = '', ''
    for x0, x1 in ((-40, 800), (1790, W + 40)):
        x = x0
        while x < x1:
            t = min(1.0, max(0.0, (abs(x - CX) - 330) / (CX - 330)))
            if t > 0.25 and rng.random() < 0.8:
                h = rng.uniform(80, 120) + 220 * t * rng.uniform(0.5, 1)
                y = ground(x) + 12
                trees += pine(rng, x, y, h)
                snow += f'M{f(x)},{f(y - h)} l{f(-h * 0.09)},{f(h * 0.24)} l{f(h * 0.07)},{f(-h * 0.03)} Z '
            x += rng.uniform(34, 74)
    # a standing stone with runes on the left slope
    sx, sy = 905, ground(905) + 26
    stone = f'M{f(sx - 34)},{f(sy)} L{f(sx - 38)},{f(sy - 92)} Q{f(sx - 26)},{f(sy - 142)} {f(sx + 4)},{f(sy - 146)} Q{f(sx + 34)},{f(sy - 132)} {f(sx + 36)},{f(sy - 84)} L{f(sx + 30)},{f(sy)} Z'
    runes = ''.join(
        f'M{f(sx - 14 + dx)},{f(sy - 104 + dy)} v22 m0,-20 l9,7 m-9,1 l9,7'
        if k % 2 else f'M{f(sx - 14 + dx)},{f(sy - 104 + dy)} v22 m0,-14 l9,-7 m-9,15 l9,7'
        for k, (dx, dy) in enumerate([(0, 0), (19, 2), (2, 32), (20, 34), (1, 64)])
    )
    defs = vgrad('n', 1020, H, [(0, '#28424e'), (0.3, '#132630'), (1, '#0a141c')])
    return svg(
        path(trees, '#08151d') + path(snow, SNOW, ' fill-opacity="0.35"') + path(close_down(d), 'url(#n)') + line(d, SNOW, 0.4, 4)
        + path(stone, '#0e1f28') + line(runes, '#8fe0c4', 0.75, 2.6), defs,
    )


def fjord_night_far(rng):
    body = ''
    for x, top, half in ((150, 410, 260), (520, 350, 330), (980, 420, 260), (1390, 380, 300), (1800, 430, 250), (2210, 350, 330), (2540, 390, 280)):
        o, s = alp(rng, x, top, 640, half)
        body += path(o, 'url(#f)') + path(s, '#0b1720', ' fill-opacity="0.7"')
    g, x = 520, TOWER_X
    hill = smooth([(px, 600 - 78 * math.exp(-(((px - x) / 270) ** 4)) + rng.uniform(-5, 5)) for px in range(-60, NW + 121, 110)])
    hall = rect(x - 60, g - 26, 120, 34) + f'M{x - 74},{g - 24} L{x - 40},{g - 58} H{x + 40} L{x + 74},{g - 24} Z' + rect(x - 26, g - 82, 52, 28) + gable(x - 26, g - 80, 52, 46, 7)
    defs = vgrad('f', 340, NH, [(0, '#1b303c'), (1, '#0f1e28')]) + vgrad('h', 500, NH, [(0, '#12242f'), (1, '#0c1922')]) + spot('w', '#ffb45c', 0.34)
    return nsvg(body + path(hall, '#0a161e') + path(close_night(hill), 'url(#h)') + line(hill, SNOW, 0.12, 2) + lights([(x - 40, g - 16), (x + 34, g - 16), (x - 3, g - 72)], 'w', '#ffb45c', 15, 6, 11), defs)


# =============================================================== oasis – sunset, a domed city, dunes and palms

SUN = '#ffd9a0'


def onion(cx, y, r, neck=0.82, tall=1.55):
    """Onion dome standing on y with radius r, with its spire."""
    top = y - r * tall
    return (
        f'M{f(cx - r * neck)},{f(y)} C{f(cx - r * 1.32)},{f(y - r * 0.62)} {f(cx - r * 0.72)},{f(y - r * 1.12)} {f(cx)},{f(top)} '
        f'C{f(cx + r * 0.72)},{f(y - r * 1.12)} {f(cx + r * 1.32)},{f(y - r * 0.62)} {f(cx + r * neck)},{f(y)} Z '
        f'M{f(cx - 1.6)},{f(top + 6)} V{f(top - r * 0.42)} H{f(cx + 1.6)} V{f(top + 6)} Z'
    )


def moon_tip(cx, y, r=5):
    return f'M{f(cx - r)},{f(y - r)} A{r},{r} 0 1 0 {f(cx + r)},{f(y - r)} A{f(r * 1.05)},{f(r * 1.05)} 0 0 1 {f(cx - r)},{f(y - r)} Z'


def arch(x, y, w, h):
    """Pointed arch standing on y."""
    return f'M{f(x)},{f(y)} V{f(y - h * 0.55)} Q{f(x + w * 0.04)},{f(y - h * 0.84)} {f(x + w / 2)},{f(y - h)} Q{f(x + w * 0.96)},{f(y - h * 0.84)} {f(x + w)},{f(y - h * 0.55)} V{f(y)} Z'


def minaret(x, y, w, h):
    """(tower, cap) of a minaret with two balconies."""
    t = rect(x - w / 2, y - h, w, h) + rect(x - w * 0.85, y - h * 0.62, w * 1.7, 8) + rect(x - w * 0.85, y - h, w * 1.7, 9) + rect(x - w * 0.36, y - h - 34, w * 0.72, 36)
    return t, onion(x, y - h - 32, w * 0.46, tall=2.3)


def palm(rng, x, y, h, lean=0.0):
    """A date palm: curved trunk + drooping fronds with a cut lower edge."""
    tx, ty = x + lean * h, y - h
    w = h * 0.028
    trunk = (
        f'M{f(x - w * 1.5)},{f(y)} Q{f(x + lean * h * 0.15 - w)},{f(y - h * 0.55)} {f(tx - w * 0.7)},{f(ty)} L{f(tx + w * 0.7)},{f(ty)} '
        f'Q{f(x + lean * h * 0.15 + w * 1.2)},{f(y - h * 0.55)} {f(x + w * 1.7)},{f(y)} Z '
    )
    out = trunk
    for a in (-200, -172, -146, -118, -92, -64, -36, -8, 18):
        ang = math.radians(a + rng.uniform(-8, 8))
        length = h * rng.uniform(0.34, 0.44)
        ex, ey = tx + math.cos(ang) * length, ty + math.sin(ang) * length * 0.62 + length * 0.42
        mx, my = tx + math.cos(ang) * length * 0.55, ty + math.sin(ang) * length * 0.72 - length * 0.06
        # the lower edge is notched like leaflets
        back = ''
        for i in range(1, 6):
            t = 1 - i / 6
            bx = (1 - t) ** 2 * tx + 2 * (1 - t) * t * mx + t * t * ex
            by = (1 - t) ** 2 * ty + 2 * (1 - t) * t * my + t * t * ey
            back += f'L{f(bx + rng.uniform(-3, 3))},{f(by + h * 0.075)} L{f(bx)},{f(by + h * 0.018)} '
        out += f'M{f(tx)},{f(ty)} Q{f(mx)},{f(my)} {f(ex)},{f(ey)} {back}Z '
    return out


def dune(points):
    return smooth(points)


def camel(x, y, s):
    def p(dx, dy):
        return f'{f(x + dx * s)},{f(y + dy * s)}'

    body = f'M{p(-26, -30)} Q{p(-20, -44)} {p(-10, -42)} Q{p(-4, -60)} {p(5, -43)} Q{p(16, -44)} {p(22, -36)} Q{p(32, -34)} {p(36, -56)} L{p(47, -58)} L{p(48, -52)} L{p(40, -50)} Q{p(38, -24)} {p(22, -22)} Q{p(0, -16)} {p(-22, -20)} Z '
    legs = ''.join(f'M{p(dx, -24)} L{p(dx + k, 0)} L{p(dx + k + 4, 0)} L{p(dx + 6, -24)} Z ' for dx, k in ((-23, -3), (-15, 3), (12, -2), (19, 3)))
    rider = f'M{p(-5, -52)} Q{p(0, -80)} {p(5, -52)} Z M{p(-4, -76)} a{f(4.4 * s)},{f(4.4 * s)} 0 1 0 {f(8.8 * s)},0 a{f(4.4 * s)},{f(4.4 * s)} 0 1 0 {f(-8.8 * s)},0 Z '
    return body + legs + rider


def oasis_sky(rng):
    defs = vgrad('s', 0, H, [(0, '#1c1030'), (0.2, '#3d1c4a'), (0.36, '#7b2f5a'), (0.47, '#c14f5c'), (0.56, '#ee7f5b'), (0.64, '#ffb06c'), (1, '#ffd493')])
    defs += rgrad('g', CX, 760, 1200, [(0, '#ffe2ab', 0.85), (0.24, '#ffab6e', 0.45), (0.6, '#e8606a', 0.12), (1, '#e8606a', 0)], sy=0.6)
    defs += vgrad('sun', 470, 1030, [(0, '#fff0cc'), (0.55, SUN), (1, '#ff9f63')])
    return svg(
        f'<rect width="{W}" height="{H}" fill="url(#s)"/><rect width="{W}" height="{H}" fill="url(#g)"/>'
        + stars(rng, 150, 430, '#ffeadb') + f'<circle cx="{CX}" cy="760" r="286" fill="url(#sun)"/>', defs,
    )


def oasis_clouds(rng):
    """Long flat evening clouds, some across the sun."""
    defs = vgrad('c', 430, 830, [(0, '#8d3c66'), (0.6, '#d8655f'), (1, '#ffb27a')])
    body = ''
    for cx, cy, length, thick in ((520, 520, 760, 13), (860, 610, 520, 9), (1700, 560, 700, 12), (2140, 470, 620, 14), (1290, 700, 560, 8), (330, 690, 520, 9), (2230, 660, 560, 9), (1080, 800, 460, 7)):
        n = 12
        up = [(cx - length / 2 + length * i / n, cy - thick * math.sin(math.pi * i / n) * rng.uniform(0.7, 1.5)) for i in range(n + 1)]
        down = [(cx + length / 2 - length * i / n, cy + thick * 0.35 * math.sin(math.pi * i / n)) for i in range(n + 1)]
        body += path(smooth(up) + ' L' + smooth(down)[1:] + ' Z', 'url(#c)', ' fill-opacity="0.75"')
    return svg(body, defs)


def oasis_far(rng):
    """Table mountains in the haze."""
    def mesa(x, top, w, base=1010):
        s = w * 0.16
        return poly([(x - w / 2 - s * 1.7, base), (x - w / 2 - s * 0.5, top + (base - top) * 0.45), (x - w / 2, top + rng.uniform(4, 14)), (x - w * 0.2, top), (x + w * 0.22, top + rng.uniform(0, 9)),
                     (x + w / 2, top + rng.uniform(4, 16)), (x + w / 2 + s * 0.5, top + (base - top) * 0.45), (x + w / 2 + s * 1.7, base)]) + 'Z'

    back = ''.join(mesa(*m) for m in ((120, 740, 420), (640, 800, 260), (1980, 790, 300), (2430, 730, 440)))
    front = ''.join(mesa(*m) for m in ((-20, 800, 300), (420, 842, 210), (2200, 838, 240), (2600, 800, 260)))
    defs = vgrad('b', 730, 1010, [(0, '#a4486a'), (1, '#e98a6b')]) + vgrad('f', 800, 1010, [(0, '#7f3560'), (1, '#c9685f')])
    base = f'<rect x="-60" y="1006" width="{W + 120}" height="{H}" fill="#d9785f"/>'
    return svg(path(back, 'url(#b)') + path(front, 'url(#f)') + base, defs)


def oasis_mid(rng):
    """Dunes with a lit and a shaded side, a caravan walking the crest on the left."""
    defs = vgrad('d1', 900, 1200, [(0, '#c0605d'), (1, '#6c2f55')]) + vgrad('d2', 960, 1300, [(0, '#8d4058'), (1, '#43204a')]) + vgrad('sh', 900, 1250, [(0, '#5d2850'), (1, '#371a42')])
    one = [(-60, 930), (260, 900), (560, 938), (860, 990), (1120, 1010), (1440, 1008), (1740, 972), (2060, 910), (2340, 926), (W + 60, 890)]
    two = [(-60, 1010), (300, 1030), (640, 985), (960, 1040), (1280, 1066), (1620, 1040), (1960, 1000), (2300, 1046), (W + 60, 1000)]
    d1, d2 = dune(one), dune(two)
    shade = 'M260,900 Q420,905 560,938 Q700,966 860,990 Q640,1010 480,1100 Q330,1010 260,900 Z M2060,910 Q2200,916 2340,926 Q2460,910 2620,890 V1100 Q2300,1060 2060,910 Z'
    camels = ''.join(camel(x, y, 1.02) for x, y in ((150, 910), (225, 903), (300, 903), (378, 911), (452, 922)))
    ropes = 'M196,850 Q208,862 200,868 M271,846 Q284,858 276,862 M346,846 Q360,860 352,868 M424,856 Q438,870 430,878'
    body = path(close_down(d1), 'url(#d1)') + path(shade, 'url(#sh)', ' fill-opacity="0.55"') + edge(d1, '#ffc58d', 0.55)
    body += path(camels, '#3c1b3f') + line(ropes, '#3c1b3f', 1, 1.6)
    body += path(close_down(d2), 'url(#d2)') + edge(d2, '#ffb080', 0.32)
    return svg(body, defs)


STONE, STONE_LIT, TILE = '#4a2350', '#6c3558', '#256d78'


def oasis_city(rng):
    g = 930
    walls, tiles, tiles_front = '', '', ''
    # back row: towers, minarets and small domes
    for x, w, h in ((CX - 330, 24, 235), (CX + 330, 24, 235), (CX - 176, 26, 330), (CX + 176, 26, 330)):
        t, cap = minaret(x, g, w, h)
        walls += t
        tiles += cap
    # the great dome on its drum
    walls += rect(CX - 116, g - 190, 232, 200) + rect(CX - 98, g - 222, 196, 36)
    tiles += onion(CX, g - 220, 92, 0.94, 1.5)
    for s in (-1, 1):
        walls += rect(CX + s * 250 - 58, g - 124, 116, 134) + rect(CX + s * 250 - 44, g - 142, 88, 22)
        tiles += onion(CX + s * 250, g - 140, 42, 0.94, 1.5)
        walls += rect(CX + s * 420 - 46, g - 84, 92, 94) + rect(CX + s * 420 - 32, g - 98, 64, 18)
        tiles_front += onion(CX + s * 420, g - 96, 30, 0.94, 1.5)
        for k, (dx, bw, bh) in enumerate(((505, 74, 62), (575, 66, 44), (640, 58, 56))):
            walls += rect(CX + s * dx - bw / 2, g - bh, bw, bh + 10)
            if k != 1:
                tiles_front += onion(CX + s * dx, g - bh + 1, bw * 0.3, 0.94, 1.35)
    wall = rect(CX - 700, g - 34, 1400, 60) + merlons(CX - 700, g - 34, 1400, mw=12, gap=9, mh=11)
    gate = rect(CX - 62, g - 118, 124, 146) + merlons(CX - 62, g - 118, 124, mw=12, gap=9, mh=12)
    # lit side facing the sun is behind: thin bright edges on the domes instead
    rims = (
        f'M{CX - 86},{g - 220} C{CX - 121},{g - 277} {CX - 66},{g - 323} {CX},{g - 358} C{CX + 66},{g - 323} {CX + 121},{g - 277} {CX + 86},{g - 220} '
        + ' '.join(f'M{f(CX + s * 250 - 39)},{g - 140} C{f(CX + s * 250 - 55)},{g - 166} {f(CX + s * 250 - 30)},{g - 187} {f(CX + s * 250)},{g - 203} C{f(CX + s * 250 + 30)},{g - 187} {f(CX + s * 250 + 55)},{g - 166} {f(CX + s * 250 + 39)},{g - 140}' for s in (-1, 1))
    )
    ribs = ''.join(f'M{f(CX + k * 34)},{g - 221} C{f(CX + k * 50)},{g - 280} {f(CX + k * 24)},{g - 322} {CX},{g - 356} ' for k in (-2, -1, 1, 2))
    big = arch(CX - 40, g - 40, 80, 120)
    niches = ''.join(arch(CX + dx - 13, g - 62, 26, 66) for dx in (-88, 88)) + ''.join(arch(CX + dx - 9, g - 192, 18, 26) for dx in (-78, -52, -26, 0, 26, 52, 78))
    door = arch(CX - 24, g + 28, 48, 92)
    spots = [(CX - 254, g - 104), (CX + 246, g - 104), (CX - 283, g - 70), (CX + 276, g - 70), (CX - 424, g - 64), (CX + 416, g - 64), (CX - 508, g - 48), (CX + 500, g - 48),
             (CX - 180, g - 190), (CX + 172, g - 190), (CX - 334, g - 150), (CX + 326, g - 150), (CX - 580, g - 30), (CX + 640, g - 40)]
    # the ground of the oasis and its pool with the mirrored light
    bank = dune([(CX - 1340, 1060), (CX - 980, 1000), (CX - 640, g + 24), (CX, g + 20), (CX + 640, g + 24), (CX + 980, 1004), (CX + 1340, 1070)])
    pool = f'M{CX - 420},{g + 104} Q{CX - 250},{g + 64} {CX},{g + 62} Q{CX + 260},{g + 64} {CX + 430},{g + 106} Q{CX + 280},{g + 158} {CX},{g + 160} Q{CX - 270},{g + 158} {CX - 420},{g + 104} Z'
    glints = ''.join(
        f'<rect x="{f(CX + rng.gauss(0, 120) - w / 2)}" y="{f(g + 74 + i * 6.6)}" width="{f(w)}" height="2.6" rx="1.3" fill="#ffe7bd" fill-opacity="{rng.uniform(0.35, 0.85):.2f}"/>'
        for i, w in enumerate([90, 60, 130, 80, 150, 70, 110, 160, 60, 100, 50, 70])
    )
    small_palms = ''.join(palm(rng, x, y, h, l) for x, y, h, l in ((CX - 470, g + 84, 120, 0.12), (CX - 520, g + 92, 96, -0.12), (CX + 478, g + 88, 128, -0.12), (CX + 540, g + 90, 92, 0.14), (CX - 384, g + 128, 84, 0.1), (CX + 402, g + 134, 78, -0.1)))
    defs = spot('w', '#ffd08a', 0.55) + vgrad('b', g, 1200, [(0, '#5b2b50'), (0.5, '#3d1c47'), (1, '#2b1435')]) + vgrad('p', g + 60, g + 160, [(0, '#ffc38c'), (0.5, '#c0626e'), (1, '#3c6f80')])
    defs += vgrad('df', g - 60, g + 28, [(0, '#ffe9b5'), (1, '#ff9d55')]) + rgrad('dg', CX, g - 10, 130, [(0, '#ffc778', 0.6), (1, '#ffc778', 0)])
    defs += vgrad('t', g - 360, g - 90, [(0, '#3a98a0'), (1, '#1c4a63')]) + vgrad('st', g - 340, g + 30, [(0, STONE_LIT), (1, STONE)])
    body = (
        path(tiles, 'url(#t)') + path(walls, 'url(#st)') + line(ribs, '#8fe0da', 0.35, 2) + line(rims, '#ffe0a8', 0.7, 2.4)
        + path(big + niches, '#371a42') + path(tiles_front, TILE)
        + path(wall, '#3a1b43') + path(gate, '#54294f') + path(close_down(bank), 'url(#b)') + edge(bank, '#ffb584', 0.4)
        + f'<circle cx="{CX}" cy="{g - 10}" r="130" fill="url(#dg)"/>' + path(door, 'url(#df)')
        + lights(spots, 'w', '#ffd795', 20) + path(pool, 'url(#p)') + line(pool, '#ffd9ab', 0.5, 2) + glints + path(small_palms, '#2c1334')
        + flag(CX - 62 + 6, g - 126, STONE, '#e2604f', 30) + flag(CX + 62 - 6, g - 126, STONE, '#e2604f', 30)
    )
    return svg(body, defs)


def oasis_near(rng):
    left = [(-60, 1010), (220, 1060), (520, 1180), (860, 1300), (1220, 1370), (1600, 1390), (W + 60, 1420)]
    right = [(-60, 1430), (900, 1410), (1360, 1370), (1700, 1290), (2040, 1170), (2320, 1070), (W + 60, 1020)]
    d1, d2 = dune(left), dune(right)
    palms = ''.join(palm(rng, x, y, h, l) for x, y, h, l in ((70, 1060, 430, 0.1), (190, 1080, 330, -0.1), (330, 1120, 390, 0.13), (470, 1180, 230, -0.08),
                                                         (2490, 1060, 450, -0.1), (2370, 1080, 340, 0.1), (2230, 1130, 380, -0.14), (2090, 1180, 220, 0.08)))
    defs = vgrad('n', 1010, H, [(0, '#3a1c40'), (0.5, '#27142e'), (1, '#1a0f1c')])
    return svg(path(palms, '#200f28') + path(close_down(d1), 'url(#n)') + path(close_down(d2), 'url(#n)') + edge(d1, '#ff9f74', 0.16) + edge(d2, '#ff9f74', 0.16), defs)


def oasis_night_far(rng):
    d = dune([(-60, 470), (300, 430), (700, 480), (1100, 440), (1500, 490), (1900, 450), (2300, 470), (NW + 60, 430)])
    x, g = TOWER_X, 540
    hill = dune([(-60, 600), (500, 560), (1000, 600), (1500, 590), (1880, 556), (x, g), (2420, 556), (NW + 60, 590)])
    t1, c1 = minaret(x - 74, g + 6, 11, 96)
    t2, c2 = minaret(x + 74, g + 6, 11, 96)
    city = rect(x - 44, g - 50, 88, 58) + onion(x, g - 48, 34, 0.94, 1.5) + rect(x - 120, g - 24, 240, 32) + onion(x - 104, g - 23, 13) + onion(x + 104, g - 23, 13) + t1 + c1 + t2 + c2
    defs = vgrad('f', 420, NH, [(0, '#2e1932'), (1, '#1f1222')]) + vgrad('h', 520, NH, [(0, '#28152c'), (1, '#1d101f')]) + spot('w', '#ffc27a', 0.34)
    return nsvg(path(close_night(d), 'url(#f)') + line(d, '#c98a9a', 0.16, 2) + path(city, '#170b1a') + path(close_night(hill), 'url(#h)') + line(hill, '#c98a9a', 0.08, 2)
                + lights([(x - 30, g - 34), (x + 24, g - 34), (x - 3, g - 34)], 'w', '#ffc27a', 15, 6, 11), defs)


# =============================================================== jade – karst towers in the mist, a pagoda

MIST = '#cfe0cd'
PX = 1800  # the pagoda stands right of the centre, the wordmark left of it


def karst(rng, x, top, base, half):
    """A steep rounded limestone tower."""
    n = 6
    left = [(x - half * (0.42 + 0.58 * (i / n) ** 0.7) + rng.uniform(-0.1, 0.1) * half, top + (base - top) * (i / n)) for i in range(1, n + 1)]
    right = [(x + half * (0.42 + 0.58 * (i / n) ** 0.7) + rng.uniform(-0.1, 0.1) * half, top + (base - top) * (i / n)) for i in range(1, n + 1)]
    crown = [(x - half * 0.26, top + (base - top) * 0.045), (x + rng.uniform(-0.08, 0.08) * half, top), (x + half * 0.27, top + (base - top) * 0.05)]
    return smooth(list(reversed(left)) + crown + right) + ' Z'


def mist_band(gid, y, thick, color, opacity):
    return (
        vgrad(gid, y - thick, y + thick, [(0, color, 0), (0.55, color, opacity), (1, color, 0)]),
        f'<rect x="-60" y="{f(y - thick)}" width="{W + 120}" height="{f(thick * 2)}" fill="url(#{gid})"/>',
    )


def eaves(cx, y, w, h):
    """A roof tier with upturned corners, standing on y."""
    e = w / 2
    return (
        f'M{f(cx - e)},{f(y - h * 0.34)} Q{f(cx - e * 0.72)},{f(y + 1)} {f(cx - e * 0.4)},{f(y)} H{f(cx + e * 0.4)} Q{f(cx + e * 0.72)},{f(y + 1)} {f(cx + e)},{f(y - h * 0.34)} '
        f'Q{f(cx + e * 0.62)},{f(y - h * 0.34)} {f(cx + e * 0.38)},{f(y - h)} H{f(cx - e * 0.38)} Q{f(cx - e * 0.62)},{f(y - h * 0.34)} {f(cx - e)},{f(y - h * 0.34)} Z '
    )


def pagoda(cx, g, tiers=5, w=190, s=1.0):
    """(walls, roofs, windows) of a pagoda standing on g."""
    walls, roofs, spots = '', '', []
    y = g
    for i in range(tiers):
        bw = w * (1 - i * 0.15) * s
        bh = (58 - i * 5) * s
        walls += rect(cx - bw * 0.33, y - bh, bw * 0.66, bh + 3)
        for k in (-1, 0, 1):
            spots.append((cx + k * bw * 0.19 - 4 * s, y - bh * 0.66))
        y -= bh
        rh = (36 - i * 2.4) * s
        roofs += eaves(cx, y + 6 * s, bw * 1.18, rh)
        y -= rh - 7 * s
    roofs += rect(cx - 2.4 * s, y - 62 * s, 4.8 * s, 64 * s) + ''.join(f'M{f(cx - r * s)},{f(y - k * s)} a{f(r * s)},{f(r * 0.45 * s)} 0 1 0 {f(2 * r * s)},0 a{f(r * s)},{f(r * 0.45 * s)} 0 1 0 {f(-2 * r * s)},0 Z ' for r, k in ((11, 10), (9, 22), (7, 33), (5, 43)))
    return walls, roofs, spots


def cypress_pine(x, y, s, flip=1):
    """A leaning mountain pine with flat cloud-like crowns."""
    def p(dx, dy):
        return f'{f(x + dx * s * flip)},{f(y + dy * s)}'

    trunk = f'M{p(-6, 4)} C{p(2, -40)} {p(-14, -70)} {p(16, -112)} C{p(30, -132)} {p(28, -150)} {p(46, -170)} L{p(52, -166)} C{p(38, -142)} {p(40, -126)} {p(24, -102)} C{p(4, -66)} {p(16, -40)} {p(8, 4)} Z '
    crowns = ''
    for dx, dy, r in ((52, -176, 46), (4, -128, 38), (64, -132, 32), (-22, -92, 28)):
        crowns += f'M{p(dx - r, dy + 8)} C{p(dx - r * 1.05, dy - r * 0.3)} {p(dx - r * 0.5, dy - r * 0.42)} {p(dx - r * 0.34, dy - r * 0.3)} C{p(dx - r * 0.16, dy - r * 0.72)} {p(dx + r * 0.36, dy - r * 0.66)} {p(dx + r * 0.4, dy - r * 0.28)} C{p(dx + r * 0.78, dy - r * 0.42)} {p(dx + r * 1.08, dy - r * 0.1)} {p(dx + r, dy + 8)} Q{p(dx, dy + 2)} {p(dx - r, dy + 8)} Z '
    return trunk + crowns


def bamboo(rng, x, y, h, lean):
    """One stalk with joints and leaves."""
    out, n = '', 9
    w = h * 0.011
    prev = (x, y)
    for i in range(1, n + 1):
        t = i / n
        cur = (x + lean * h * t * t, y - h * t)
        ww = w * (1 - 0.45 * t)
        out += f'M{f(prev[0] - ww)},{f(prev[1] - 2)} L{f(cur[0] - ww)},{f(cur[1] + 2)} L{f(cur[0] + ww)},{f(cur[1] + 2)} L{f(prev[0] + ww)},{f(prev[1] - 2)} Z '
        if t > 0.34:
            for _ in range(3):
                a = rng.choice([-1, 1]) * rng.uniform(0.15, 0.9) + math.pi / 2
                length = h * rng.uniform(0.09, 0.15)
                ex, ey = cur[0] + math.cos(a) * length, cur[1] + abs(math.sin(a)) * length * 0.75
                nx, ny = -(ey - cur[1]) / length * w * 1.5, (ex - cur[0]) / length * w * 1.5
                mx, my = (cur[0] * 0.6 + ex * 0.4), (cur[1] * 0.6 + ey * 0.4)
                out += f'M{f(cur[0])},{f(cur[1])} Q{f(mx + nx)},{f(my + ny)} {f(ex)},{f(ey)} Q{f(mx - nx)},{f(my - ny)} {f(cur[0])},{f(cur[1])} Z '
        prev = cur
    return out


def jade_sky(rng):
    defs = vgrad('s', 0, H, [(0, '#081512'), (0.25, '#0f2a24'), (0.45, '#2a5348'), (0.6, '#6f9583'), (0.72, '#b4c9b0'), (1, '#cfdcc2')])
    defs += rgrad('g', 1500, 560, 900, [(0, '#f2dfb6', 0.5), (0.4, '#d9c79c', 0.16), (1, '#d9c79c', 0)], sy=0.75)
    defs += vgrad('sun', 330, 700, [(0, '#e4573c'), (1, '#e98a5c')])
    # the red sun behind the pagoda, cut by two strokes of mist
    sun = f'<circle cx="1500" cy="500" r="168" fill="url(#sun)"/>'
    birds = ''.join(f'M{x},{y} q{12 * s},{-11 * s} {23 * s},{-1 * s} q{10 * s},{-10 * s} {23 * s},{1 * s} q{-13 * s},{-4 * s} {-22 * s},{6 * s} q{-10 * s},{-9 * s} {-24 * s},{-6 * s} Z ' for x, y, s in ((1190, 420, 1.0), (1262, 384, 0.8), (1130, 372, 0.7), (1330, 432, 0.6)))
    return svg(f'<rect width="{W}" height="{H}" fill="url(#s)"/><rect width="{W}" height="{H}" fill="url(#g)"/>' + stars(rng, 90, 330, '#eef5e4') + sun + path(birds, '#16332b'), defs)


def jade_mist(rng):
    """Painted strokes of mist: stacked bars with round ends, the way ink landscapes draw clouds."""
    body, defs = '', ''
    for i, (cx, cy, length, s) in enumerate(((1470, 590, 620, 1.0), (560, 610, 700, 1.1), (2200, 500, 520, 0.9), (900, 716, 460, 0.8))):
        defs += (
            f'<linearGradient id="c{i}" gradientUnits="userSpaceOnUse" x1="{cx - length / 2}" y1="0" x2="{cx + length / 2}" y2="0">'
            f'<stop offset="0" stop-color="{MIST}" stop-opacity="0"/><stop offset=".28" stop-color="{MIST}" stop-opacity=".6"/>'
            f'<stop offset=".72" stop-color="{MIST}" stop-opacity=".6"/><stop offset="1" stop-color="{MIST}" stop-opacity="0"/></linearGradient>'
        )
        for k, (dx, w) in enumerate(((0.06, 0.34), (-0.05, 0.62), (0.04, 0.96), (-0.1, 0.5))):
            h = (11 - k) * s
            body += f'<rect x="{f(cx + dx * length - w * length / 2)}" y="{f(cy + k * 19 * s)}" width="{f(w * length)}" height="{f(h)}" rx="{f(h / 2)}" fill="url(#c{i})"/>'
    return svg(body, defs)


def jade_far(rng):
    spec = [(60, 560, 120), (250, 640, 90), (420, 520, 110), (640, 690, 90), (800, 610, 84), (980, 742, 80), (1180, 700, 74), (1330, 770, 90), (2020, 640, 90), (2180, 540, 120), (2360, 660, 90), (2520, 560, 120)]
    d = ''.join(karst(rng, x, top, 1080, half) for x, top, half in spec)
    defs = vgrad('k', 520, 1040, [(0, '#5f8b7a'), (0.6, '#93b39f'), (1, '#c2d3bb')])
    m, mb = mist_band('m', 1000, 130, MIST, 0.85)
    return svg(path(d, 'url(#k)') + mb + f'<rect x="-60" y="1000" width="{W + 120}" height="{H}" fill="#a9c2ab"/>', defs + m)


def jade_mid(rng):
    spec = [(-20, 560, 170), (190, 700, 130), (390, 780, 110), (590, 860, 100), (1060, 880, 90), (1240, 850, 86), (2110, 760, 120), (2320, 660, 150), (2540, 540, 170)]
    d = ''.join(karst(rng, x, top, 1160, half) for x, top, half in spec)
    trees = ''.join(cypress_pine(x, y, s, fl) for x, y, s, fl in ((-10, 572, 0.42, 1), (176, 712, 0.34, -1), (2330, 672, 0.42, -1), (2110, 772, 0.32, 1), (1240, 862, 0.26, 1)))
    defs = vgrad('k', 560, 1120, [(0, '#1f4a3d'), (0.55, '#47725f'), (1, '#9ab8a0')]) + vgrad('w', 1060, H, [(0, '#a6c1a9'), (0.18, '#5d8773'), (0.55, '#1e443a'), (1, '#0f241e')])
    m, mb = mist_band('m', 1056, 96, MIST, 0.9)
    water = f'<rect x="-60" y="1062" width="{W + 120}" height="{H}" fill="url(#w)"/>'
    for _ in range(46):
        y = 1080 + 220 * rng.random() ** 1.5
        t = (y - 1080) / 220
        water += f'<rect x="{f(rng.uniform(0, W))}" y="{f(y)}" width="{f(rng.uniform(40, 190))}" height="{f(1.4 + 2 * t)}" rx="1.5" fill="#eaf2dd" fill-opacity="{0.34 * (1 - t) + 0.04:.2f}"/>'
    # the sun on the water
    water += ''.join(f'<rect x="{f(1500 - w / 2 + rng.uniform(-16, 16))}" y="{f(1092 + i * 15)}" width="{f(w)}" height="4" rx="2" fill="#e4573c" fill-opacity="{0.5 - i * 0.05:.2f}"/>' for i, w in enumerate([150, 110, 170, 90, 130, 70, 100, 50, 60]))
    return svg(path(trees, '#173a30') + path(d, 'url(#k)') + mb + water, defs + m)


INK, ROOF, VERMILION = '#12302a', '#0f2722', '#c8442c'


def jade_pagoda(rng):
    g = 850
    rock = [(PX - 520, 1130), (PX - 400, 1088), (PX - 330, 1010), (PX - 262, 940), (PX - 210, 880), (PX - 150, g + 4), (PX + 150, g), (PX + 214, 872), (PX + 262, 950), (PX + 320, 1000), (PX + 372, 1090), (PX + 470, 1130)]
    rock_d = smooth(rock)
    walls, roofs, spots = pagoda(PX, g, 5, 214, 1.12)
    # gatehouse left of it and a wall
    hall_w = rect(PX - 178, g - 34, 92, 42)
    hall_r = eaves(PX - 132, g - 30, 146, 34)
    balustrade = ''.join(rect(PX - 150 + i * 20, g - 12, 4, 16) for i in range(17)) + rect(PX - 152, g - 14, 326, 4)
    # an arched bridge to the smaller rock on the left, with a pavilion
    bx = PX - 560
    small = smooth([(bx - 190, 1130), (bx - 130, 1080), (bx - 92, 1010), (bx - 54, 988), (bx + 60, 988), (bx + 98, 1012), (bx + 130, 1080), (bx + 200, 1130)])
    pav = rect(bx - 34, 938, 6, 52) + rect(bx + 28, 938, 6, 52) + rect(bx - 14, 944, 4, 46) + rect(bx + 10, 944, 4, 46) + eaves(bx, 944, 116, 36) + rect(bx - 2, 892, 4, 18)
    bridge = f'M{bx + 84},{1006} Q{bx + 200},{936} {PX - 268},{950} L{PX - 262},{966} Q{bx + 204},{956} {bx + 92},{1022} Z'
    rail = f'M{bx + 84},{990} Q{bx + 200},{920} {PX - 268},{934}'
    posts = ''.join(
        f'M{f(x)},{f(y)} v17 '
        for x, y in (((1 - t) ** 2 * (bx + 84) + 2 * (1 - t) * t * (bx + 200) + t * t * (PX - 268), (1 - t) ** 2 * 990 + 2 * (1 - t) * t * 920 + t * t * 934) for t in (i / 11 for i in range(12)))
    )
    lanterns, lan_glow = '', ''
    for x, y in ((PX - 126, g - 62), (PX + 126, g - 62), (PX - 196, g - 40), (bx - 52, 956), (bx + 52, 956)):
        lanterns += f'<path d="M{x},{y - 12} v6" stroke="{ROOF}" stroke-width="2"/><ellipse cx="{x}" cy="{y + 3}" rx="8" ry="10" fill="#e8553a"/>'
        lan_glow += f'<circle cx="{x}" cy="{y + 3}" r="30" fill="url(#l)"/>'
    trees = cypress_pine(PX + 196, 884, 1.0, 1) + cypress_pine(PX - 262, 950, 0.72, -1) + cypress_pine(bx - 86, 1012, 0.6, -1)
    defs = spot('w', '#ffd591', 0.5) + spot('l', '#ff7a50', 0.45) + vgrad('r', g, 1130, [(0, '#1b4438'), (0.6, '#2f6151'), (1, '#6d9682')])
    defs += rgrad('aura', PX, g - 170, 480, [(0, '#f3e5bf', 0.3), (1, '#f3e5bf', 0)], sy=0.9)
    m, mb = mist_band('m', 1116, 60, MIST, 0.9)
    body = (
        f'<ellipse cx="{PX}" cy="{g - 170}" rx="480" ry="432" fill="url(#aura)"/>'
        + path(trees, '#0f2a23') + path(walls + hall_w, '#7a3224') + path(roofs + hall_r, ROOF) + line(rail + posts, VERMILION, 0.95, 3)
        + path(bridge, INK) + path(rock_d + ' Z', 'url(#r)') + path(small + ' Z', 'url(#r)') + edge(rock_d, '#e9f0d8', 0.3) + edge(small, '#e9f0d8', 0.3)
        + path(balustrade, VERMILION) + path(pav, ROOF) + lights(spots, 'w', '#ffdfa0', 17, 8, 17) + lan_glow + lanterns + mb
    )
    return svg(body, defs + m)


def jade_near(rng):
    d = smooth([(-60, 1240), (240, 1262), (560, 1330), (960, 1372), (1400, 1380), (1800, 1352), (2160, 1290), (2400, 1230), (W + 60, 1200)])
    stalks = ''.join(bamboo(rng, x, 1330, h, l) for x, h, l in ((-20, 980, 0.12), (50, 820, 0.16), (120, 1040, 0.05), (196, 700, 0.18), (2430, 760, -0.14), (2500, 960, -0.1), (2570, 1080, -0.13)))
    # a low boat with one lantern
    bx, by = 1080, 1246
    boat = f'M{bx - 92},{by - 12} Q{bx - 40},{by + 14} {bx + 40},{by + 12} Q{bx + 78},{by + 8} {bx + 100},{by - 16} Q{bx + 30},{by - 2} {bx - 92},{by - 12} Z M{bx - 26},{by} q4,-34 34,-34 q26,0 30,34 Z M{bx + 62},{by - 4} q-2,-30 6,-34 q9,4 8,34 Z M{bx + 58},{by - 36} h18 l-9,-9 Z'
    pole = f'M{bx + 84},{by + 30} L{bx + 58},{by - 74}'
    lamp = f'<circle cx="{bx - 78}" cy="{by - 26}" r="28" fill="url(#l)"/><circle cx="{bx - 78}" cy="{by - 26}" r="4.5" fill="#ffcf8a"/>'
    defs = vgrad('n', 1200, H, [(0, '#142e27'), (0.5, '#0f201b'), (1, '#0b1512')]) + spot('l', '#ffb070', 0.5)
    return svg(path(stalks, '#0a1b16') + path(boat, '#0c211b') + line(pole, '#0c211b', 1, 3) + lamp + path(close_down(d), 'url(#n)') + edge(d, '#cfe0cd', 0.12), defs)


def jade_night_far(rng):
    d = ''.join(karst(rng, x, top, 690, half) for x, top, half in ((90, 400, 110), (330, 470, 90), (620, 380, 110), (900, 500, 90), (1240, 440, 100), (1560, 510, 80), (1840, 430, 90), (2390, 400, 110), (2560, 470, 90)))
    x, g = TOWER_X, 540
    walls, roofs, spots = pagoda(x, g, 4, 104, 0.62)
    hill = smooth([(px, 616 - 76 * math.exp(-(((px - x) / 250) ** 4)) + rng.uniform(-6, 6)) for px in range(-60, NW + 121, 110)])
    defs = vgrad('f', 380, NH, [(0, '#1a3029'), (1, '#10201a')]) + vgrad('h', 520, NH, [(0, '#142720'), (1, '#0e1b16')]) + spot('w', '#ffd591', 0.32)
    return nsvg(path(d, 'url(#f)') + path(walls + roofs, '#0a1713') + path(close_night(hill), 'url(#h)') + line(hill, '#a9c8b2', 0.08, 2) + lights(spots[1::3], 'w', '#ffd591', 14, 5, 9), defs)


# =============================================================== siege – a burning fortress, trebuchets, an army at night

FIRE, SOOT = '#ff8a3c', '#120b09'
FX = 1790  # the fortress stands right of the centre, the wordmark bottom left


def flame(rng, x, y, w, h):
    """(outer, inner) tongues of fire standing on y."""
    def tongue(cx, ww, hh):
        lean = rng.uniform(-0.25, 0.25) * ww
        return (
            f'M{f(cx - ww / 2)},{f(y)} C{f(cx - ww * 0.72)},{f(y - hh * 0.4)} {f(cx - ww * 0.1)},{f(y - hh * 0.5)} {f(cx + lean)},{f(y - hh)} '
            f'C{f(cx + ww * 0.16)},{f(y - hh * 0.62)} {f(cx + ww * 0.74)},{f(y - hh * 0.42)} {f(cx + ww / 2)},{f(y)} Z '
        )

    n = max(1, round(w / 26))
    outer = ''.join(tongue(x - w / 2 + w * (i + 0.5) / n, w / n * 1.7, h * rng.uniform(0.55, 1.1)) for i in range(n))
    inner = ''.join(tongue(x - w / 2 + w * (i + 0.5) / n, w / n * 0.9, h * rng.uniform(0.3, 0.55)) for i in range(n))
    return outer, inner


def smoke(rng, x, y, w, h, lean, gid):
    """A plume rising from (x, y): puffs growing upwards, joined into one shape by overlap."""
    parts = ''
    n = 34
    for i in range(n):
        t = i / (n - 1)
        r = w * (0.25 + 1.0 * t) * rng.uniform(0.75, 1.2)
        parts += f'<ellipse cx="{f(x + lean * h * t ** 1.4 + rng.uniform(-0.35, 0.35) * r)}" cy="{f(y - h * t)}" rx="{f(r)}" ry="{f(r * 0.72)}"/>'
    return f'<g fill="url(#{gid})">{parts}</g>'


def trebuchet(x, y, s, flip=1, loaded=False):
    def p(dx, dy):
        return f'{f(x + dx * s * flip)},{f(y + dy * s)}'

    frame = f'M{p(-70, 0)} L{p(0, -128)} L{p(70, 0)} M{p(-46, 0)} L{p(0, -128)} M{p(46, 0)} L{p(0, -128)} M{p(-94, 0)} H{f(x + 98 * s * flip)} M{p(-40, -56)} H{f(x + 40 * s * flip)}'
    if loaded:  # the arm pulled down, ready
        arm, weight = f'M{p(-150, -26)} L{p(40, -150)}', rect(x + (24 if flip > 0 else -74) * s, y - 150 * s, 50 * s, 44 * s)
        sling = f'M{p(-150, -26)} L{p(-92, -8)}'
    else:  # just fired: the arm up
        arm, weight = f'M{p(-66, -330)} L{p(18, -92)}', rect(x + (2 if flip > 0 else -46) * s, y - 100 * s, 44 * s, 42 * s)
        sling = f'M{p(-66, -330)} Q{p(-30, -372)} {p(4, -366)}'
    return line(frame, SOOT, 1, f(9 * s)) + line(arm, SOOT, 1, f(11 * s)) + path(weight, SOOT) + line(sling, SOOT, 1, f(3 * s))


def siege_sky(rng):
    defs = vgrad('s', 0, H, [(0, '#0b0807'), (0.22, '#1c100d'), (0.4, '#46190f'), (0.54, '#8f2f13'), (0.64, '#d9601d'), (0.72, '#ffa347'), (1, '#ffc875')])
    defs += rgrad('g', FX, 860, 1100, [(0, '#ffdf9a', 0.7), (0.25, '#ff9a45', 0.4), (0.6, '#d9481c', 0.12), (1, '#d9481c', 0)], sy=0.7)
    return svg(f'<rect width="{W}" height="{H}" fill="url(#s)"/><rect width="{W}" height="{H}" fill="url(#g)"/>' + stars(rng, 70, 360, '#ffe6cf'), defs)


def siege_smoke(rng):
    defs = vgrad('m', 120, 900, [(0, '#120c0b'), (0.5, '#2a1512'), (1, '#7a3018')])
    body = smoke(rng, FX + 40, 820, 74, 760, 0.42, 'm') + smoke(rng, FX - 190, 840, 48, 560, 0.5, 'm') + smoke(rng, 760, 900, 40, 520, 0.6, 'm') + smoke(rng, 2380, 880, 50, 480, 0.4, 'm')
    embers = ''.join(
        f'<circle cx="{f(FX + rng.gauss(60, 380))}" cy="{f(rng.uniform(180, 820))}" r="{rng.choice([1.4, 1.8, 2.4, 3])}" fill="#ffb25c" fill-opacity="{rng.uniform(0.35, 0.95):.2f}"/>'
        for _ in range(90)
    )
    return svg(f'<g opacity="0.82">{body}</g>{embers}', defs)


def siege_far(rng):
    d = poly(ridge(rng, 800, 120, 0.56))
    defs = vgrad('m', 640, 1050, [(0, '#5e2413'), (1, '#a8431a')]) + spot('w', '#ffb45c', 0.7)
    fires = ''.join(f'<circle cx="{f(x)}" cy="{f(y)}" r="26" fill="url(#w)"/><circle cx="{f(x)}" cy="{f(y)}" r="2.6" fill="#ffe0a0"/>' for x, y in ((rng.uniform(0, W), rng.uniform(905, 980)) for _ in range(26)))
    return svg(path(close_down(d), 'url(#m)') + edge(d, '#ffb061', 0.4) + fires, defs)


def siege_mid(rng):
    d = poly(ridge(rng, 960, 62, 0.5))
    defs = vgrad('m', 880, 1200, [(0, '#371710'), (1, '#1d0f0c')]) + spot('w', '#ff9a45', 0.6)
    tents, fires = '', ''
    for i in range(20):
        x, y = rng.uniform(40, 1420), rng.uniform(1010, 1075)
        w = rng.uniform(34, 56)
        tents += f'M{f(x - w)},{f(y)} L{f(x)},{f(y - w * 0.86)} L{f(x + w)},{f(y)} Z M{f(x - 1.4)},{f(y - w * 0.8)} v-16 h2.8 v16 Z '
        if rng.random() < 0.55:
            fires += f'<circle cx="{f(x + w + 14)}" cy="{f(y - 4)}" r="30" fill="url(#w)"/><circle cx="{f(x + w + 14)}" cy="{f(y - 4)}" r="3.4" fill="#ffdc9a"/>'
    return svg(path(close_down(d), 'url(#m)') + edge(d, '#ff9a4e', 0.34) + path(tents, '#160c0a') + fires, defs)


def siege_fortress(rng):
    g = 905
    hill = smooth([(-60, 1130), (500, 1120), (900, 1096), (1200, 1060), (FX - 380, 972), (FX - 290, g + 4), (FX + 290, g), (FX + 390, 966), (2320, 1050), (W + 60, 1090)])
    # keep, walls and round towers; the left tower is broken
    fort = rect(FX - 92, g - 262, 184, 272) + merlons(FX - 92, g - 262, 184, 18, 12, 18)
    fort += rect(FX - 40, g - 352, 80, 100) + merlons(FX - 46, g - 352, 92, 14, 10, 15)
    fort += rect(FX - 282, g - 104, 564, 114) + merlons(FX - 282, g - 104, 564, 16, 11, 15)
    fort += rect(FX + 228, g - 214, 84, 224) + rect(FX + 219, g - 228, 102, 18) + merlons(FX + 219, g - 228, 102, 14, 9, 16)
    fort += f'M{FX - 312},{g + 6} V{g - 168} l14,-10 l8,16 l16,-34 l12,8 l10,-20 l14,30 l10,-6 V{g + 6} Z '
    fort += rect(FX + 128, g - 178, 58, 90) + merlons(FX + 128, g - 178, 58, 12, 9, 13) + rect(FX - 190, g - 166, 58, 80) + merlons(FX - 190, g - 166, 58, 12, 9, 13)
    gate = f'M{FX - 34},{g + 6} V{g - 38} A34,34 0 0 1 {FX + 34},{g - 38} V{g + 6} Z'
    fo, fi = '', ''
    for x, y, w, h in ((FX - 262, g - 170, 66, 128), (FX + 4, g - 350, 74, 150), (FX + 262, g - 226, 60, 92), (FX - 120, g - 104, 96, 84), (FX + 158, g - 176, 46, 74)):
        a, b = flame(rng, x, y + 8, w, h)
        fo += a
        fi += b
    # siege tower at the wall and ladders
    tx = FX - 410
    tower = rect(tx - 42, 780, 84, 216) + merlons(tx - 42, 780, 84, 12, 8, 12) + f'M{tx + 42},{800} l66,30 v8 l-66,-22 Z ' + ''.join(rect(tx - 48, y, 96, 6) for y in (838, 892, 946))
    wheels = ''.join(f'<circle cx="{tx + d}" cy="1002" r="15" fill="{SOOT}"/>' for d in (-30, 30))
    ladders = ''.join(f'M{x},{g + 30} L{x + 44},{g - 112} M{x + 14},{g + 32} L{x + 58},{g - 110} ' + ''.join(f'M{f(x + 44 * t)},{f(g + 30 - 142 * t)} l14,2 ' for t in (0.12, 0.26, 0.4, 0.54, 0.68, 0.82)) for x in (FX - 190, FX + 92))
    # the fireball on its arc from the trebuchet to the keep
    arc = f'M930,700 Q1230,330 {FX - 230},{g - 330}'
    bx, by = FX - 236, g - 334
    trail = f'M930,700 Q1226,322 {bx},{by - 11} L{bx},{by + 11} Q1236,342 930,700 Z'
    spots = [(FX - 60, g - 220), (FX + 46, g - 220), (FX - 8, g - 220), (FX - 60, g - 160), (FX + 46, g - 160), (FX + 262, g - 180), (FX + 262, g - 120), (FX - 20, g - 316), (FX + 12, g - 316)]
    defs = vgrad('h', g, 1140, [(0, '#2c1410'), (1, '#170d0b')]) + vgrad('fo', g - 500, g - 90, [(0, '#ff6a1f'), (1, '#ffb14d')]) + spot('w', FIRE, 0.5) + spot('big', '#ff8a35', 0.62)
    defs += vgrad('gf', g - 72, g + 6, [(0, '#ffc060'), (1, '#ff6a24')]) + vgrad('b', g - 360, g, [(0, '#1e100d'), (1, '#2a1410')])
    defs += f'<linearGradient id="tr" gradientUnits="userSpaceOnUse" x1="930" y1="0" x2="{bx}" y2="0"><stop offset="0" stop-color="#ff8a3c" stop-opacity="0"/><stop offset="1" stop-color="#ffc46b" stop-opacity=".85"/></linearGradient>'
    halos = ''.join(f'<circle cx="{x}" cy="{y}" r="{r}" fill="url(#big)"/>' for x, y, r in ((FX - 262, g - 230, 190), (FX + 4, g - 420, 230), (FX + 262, g - 270, 150), (FX - 120, g - 140, 150)))
    body = (
        halos + path(fort, 'url(#b)') + path(fo, 'url(#fo)', ' fill-opacity="0.95"') + path(fi, '#ffe9b0')
        + lights(spots, 'w', '#ffb35a', 24, 9, 20) + path(close_down(hill), 'url(#h)') + edge(hill, '#ff9a4e', 0.42) + path(gate, 'url(#gf)')
        + line(ladders, SOOT, 1, 3.4) + path(tower, SOOT) + wheels
        + path(trail, 'url(#tr)') + f'<circle cx="{bx}" cy="{by}" r="70" fill="url(#big)"/><circle cx="{bx}" cy="{by}" r="13" fill="#fff0c2"/>'
        + trebuchet(960, 1098, 1.0) + trebuchet(640, 1122, 1.12, loaded=True) + trebuchet(1235, 1060, 0.66, loaded=True)
    )
    assert arc
    return svg(body, defs)


def siege_near(rng):
    d = smooth([(-60, 1330), (320, 1318), (760, 1340), (1200, 1328), (1660, 1300), (2100, 1262), (W + 60, 1220)])

    def ground(x):
        return 1330 - max(0, x - 1200) * 0.08

    spears, men = '', ''
    x = 1150
    while x < W + 40:
        y = ground(x) + rng.uniform(4, 16)
        h = rng.uniform(150, 215) * (0.72 + 0.4 * (x - 1150) / 1400)
        lean = rng.uniform(-9, 16)
        spears += f'M{f(x)},{f(y)} L{f(x + lean)},{f(y - h)} '
        men += f'M{f(x + lean - 5)},{f(y - h + 2)} l5,-26 l5,26 Z '
        s = 0.9 + 0.5 * (x - 1150) / 1400
        hx = x + rng.uniform(-16, -8)
        men += f'M{f(hx - 17 * s)},{f(y + 30)} V{f(y - 42 * s)} Q{f(hx - 12 * s)},{f(y - 62 * s)} {f(hx - 7 * s)},{f(y - 62 * s)} q0,{f(-24 * s)} {f(7 * s)},{f(-28 * s)} q{f(7 * s)},{f(4 * s)} {f(7 * s)},{f(28 * s)} Q{f(hx + 12 * s)},{f(y - 62 * s)} {f(hx + 17 * s)},{f(y - 42 * s)} V{f(y + 30)} Z '
        x += rng.uniform(30, 50)
    banners = ''
    for bx, bh in ((1420, 330), (1880, 400), (2300, 430)):
        by = ground(bx) + 10
        banners += (
            f'<path d="M{bx},{f(by)} V{f(by - bh)} M{bx - 4},{f(by - bh + 8)} H{bx + 78}" stroke="{SOOT}" stroke-width="7"/>'
            + path(f'M{bx + 6},{f(by - bh + 10)} H{bx + 74} V{f(by - bh + 150)} L{bx + 40},{f(by - bh + 122)} L{bx + 6},{f(by - bh + 150)} Z', '#8e2417')
        )
    stakes = ''.join(f'M{f(x)},{f(1350)} L{f(x + 74 + k)},{f(1212 + k)} L{f(x + 26)},{f(1350)} Z ' for x, k in ((px + rng.uniform(-10, 10), rng.uniform(-18, 18)) for px in range(-60, 330, 74)))
    defs = vgrad('n', 1220, H, [(0, '#1e110e'), (0.5, '#17100d'), (1, '#14100e')])
    return svg(banners + line(spears, SOOT, 1, 4.5) + path(men, '#100a08') + path(stakes, '#100a08') + path(close_down(d), 'url(#n)') + edge(d, '#ff8a3c', 0.16), defs)


def siege_night_far(rng):
    d = poly(ridge(rng, 430, 76, 0.55, x1=NW + 60))
    x, g = TOWER_X, 548
    hill = smooth([(px, 612 - 66 * math.exp(-(((px - x) / 270) ** 4)) + rng.uniform(-6, 6)) for px in range(-60, NW + 121, 110)])
    ruin = rect(x + 30, g - 88, 46, 96) + merlons(x + 26, g - 88, 54, 9, 6, 9) + rect(x + 76, g - 34, 96, 42) + merlons(x + 76, g - 34, 96, 9, 7, 8)
    defs = vgrad('f', 340, NH, [(0, '#2a1a15'), (1, '#1c1310')]) + vgrad('h', 530, NH, [(0, '#231713'), (1, '#191210')]) + spot('w', FIRE, 0.36)
    return nsvg(path(close_night(d), 'url(#f)') + line(d, '#c98a6a', 0.14, 2) + path(ruin, '#110b09') + trebuchet(x - 70, g + 8, 0.42) + path(close_night(hill), 'url(#h)') + line(hill, '#c98a6a', 0.07, 2)
                + lights([(x + 50, g - 68), (x + 50, g - 36)], 'w', FIRE, 18, 6, 11), defs)


# =============================================================== shared: the near layer of the quiet landscape


def night_near(rng, trees, top, bottom, ink, rim):
    """Low dark ground at the bottom of the viewport; ends in the footer's colour."""
    def ground(x):
        return 628 - 34 * math.sin(x / 410)

    d = smooth([(x, ground(x) + rng.uniform(-8, 8)) for x in range(-60, NW + 121, 110)])
    defs = vgrad('n', 560, NH, [(0, top), (1, bottom)])
    return nsvg(path(trees(rng, ground), ink) + path(close_night(d), 'url(#n)') + line(d, rim, 0.07, 2), defs)


def edge_spots(rng, spec):
    """x positions crowded at the edges of the picture: [(lo, hi, n, edge)] → (x, closeness to the edge)."""
    for lo, hi, n, side in spec:
        for _ in range(n):
            x = rng.uniform(lo, hi)
            yield x, 1 - min(1.0, abs(x - side) / (hi - lo))


SIDES = ((-20, 640, 10, 0), (2290, NW + 20, 6, NW))


def fjord_trees(rng, ground):
    return ''.join(pine(rng, x, ground(x) + 10, 80 + 150 * t * rng.uniform(0.75, 1)) for x, t in edge_spots(rng, SIDES))


def oasis_trees(rng, ground):
    return ''.join(palm(rng, x, ground(x) + 10, 90 + 150 * t * rng.uniform(0.75, 1), rng.uniform(-0.14, 0.14)) for x, t in edge_spots(rng, ((-20, 520, 6, 0), (2320, NW + 20, 4, NW))))


def jade_trees(rng, ground):
    return ''.join(bamboo(rng, x, ground(x) + 14, 180 + 260 * t * rng.uniform(0.75, 1), rng.uniform(-0.12, 0.16)) for x, t in edge_spots(rng, ((-20, 420, 8, 0), (2380, NW + 20, 5, NW))))


def siege_trees(rng, ground):
    return ''.join(
        f'M{f(x)},{f(ground(x) + 14)} L{f(x + lean)},{f(ground(x) - 60 - 110 * t)} L{f(x + 20)},{f(ground(x) + 14)} Z '
        for x, t, lean in ((x, t, rng.uniform(24, 60)) for x, t in edge_spots(rng, ((-20, 640, 14, 0), (2200, NW + 20, 10, NW))))
    )


DESIGNS = {
    'fjord': {
        'page': '#0a141c',
        'hero': [fjord_sky, fjord_aurora, fjord_far, fjord_mid, fjord_hall, fjord_near],
        'far': fjord_night_far,
        'near': (fjord_trees, '#0d1a23', '#10202b', '#081219', SNOW),
    },
    'oasis': {
        'page': '#1a0f1c',
        'hero': [oasis_sky, oasis_clouds, oasis_far, oasis_mid, oasis_city, oasis_near],
        'far': oasis_night_far,
        'near': (oasis_trees, '#201123', '#261629', '#150a17', '#c98a9a'),
    },
    'jade': {
        'page': '#0b1512',
        'hero': [jade_sky, jade_mist, jade_far, jade_mid, jade_pagoda, jade_near],
        'far': jade_night_far,
        'near': (jade_trees, '#0f1c17', '#12221c', '#08120e', '#a9c8b2'),
    },
    'siege': {
        'page': '#14100e',
        'hero': [siege_sky, siege_smoke, siege_far, siege_mid, siege_fortress, siege_near],
        'far': siege_night_far,
        'near': (siege_trees, '#1a1310', '#1f1916', '#0e0907', '#c98a6a'),
    },
}
HERO = ['sky', 'clouds', 'far', 'mid', 'castle', 'near']


def merge(docs):
    """The layers on top of each other as one document's content (ids kept apart)."""
    return ''.join(
        doc[doc.index('>') + 1 : doc.rindex('</svg>')].replace('id="', f'id="L{i}').replace('url(#', f'url(#L{i}') for i, doc in enumerate(docs)
    )


def write_card(name, hero):
    """preview.jpg of the design on /dizajn, 960x540."""
    import io

    import cairosvg
    from PIL import Image

    png = cairosvg.svg2png(bytestring=svg(merge(hero)).encode(), output_width=1920, output_height=1080)
    out = PUBLIC / 'img' / 'designs' / name
    out.mkdir(parents=True, exist_ok=True)
    Image.open(io.BytesIO(png)).convert('RGB').resize((960, 540), Image.LANCZOS).save(out / 'preview.jpg', quality=84, optimize=True, progressive=True)


def preview(name, hero, night, page):
    """Composites for checking (git-ignored .cache)."""
    import io

    import cairosvg
    from PIL import Image

    CACHE.mkdir(exist_ok=True)
    for size, doc in (
        ('desktop', svg(merge(hero), aspect='xMidYMid slice').replace('<svg ', '<svg width="1600" height="900" ', 1)),
        ('night', nsvg(f'<rect width="{NW}" height="{NH}" fill="{page}"/>' + merge(night)).replace('<svg ', '<svg width="1600" height="450" ', 1)),
    ):
        w, h = (1600, 900) if size == 'desktop' else (1600, 450)
        png = cairosvg.svg2png(bytestring=doc.encode(), output_width=w, output_height=h)
        Image.open(io.BytesIO(png)).convert('RGB').save(CACHE / f'design-{name}-{size}.jpg', quality=88)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('designs', nargs='*', help='only these (default: all)')
    parser.add_argument('--preview', action='store_true', help='render JPG previews into tools/background/.cache')
    args = parser.parse_args()
    from medieval import MEDIEVAL  # it draws with this module's helpers

    DESIGNS.update(MEDIEVAL)
    for index, (name, design) in enumerate(DESIGNS.items()):
        if args.designs and name not in args.designs:
            continue
        out = PUBLIC / 'img' / 'designs' / name
        docs = {'hero': [], 'scenery': []}
        for i, build in enumerate(design['hero']):
            docs['hero'].append((HERO[i], build(random.Random(5000 + index * 100 + i))))
        docs['scenery'].append(('far', design['far'](random.Random(5050 + index * 100))))
        near = design['near']  # trees for the common low ground, or a drawing of its own
        near_rng = random.Random(5051 + index * 100)
        docs['scenery'].append(('near', near(near_rng) if callable(near) else night_near(near_rng, *near)))
        # the header of the other pages has its text in the middle of the sky: the same sky without the sun
        without_sun = re.sub(r'<circle [^>]*fill="url\(#sun\)"/>', '', docs['hero'][0][1])
        without_sun = without_sun.replace('<g id="moon">', '<g transform="translate(1480 280) scale(0.42)" opacity="0.85">')  # aside
        if without_sun != docs['hero'][0][1]:
            docs['hero'].append(('sky-page', without_sun))
        for folder, files in docs.items():
            (out / folder).mkdir(parents=True, exist_ok=True)
            for file, doc in files:
                (out / folder / f'{file}.svg').write_text(doc, encoding='utf-8', newline='\n')
        print(name, ' '.join(f'{file}:{len(doc) / 1024:.0f}k' for files in docs.values() for file, doc in files))
        layers = [d for _, d in docs['hero'][: len(HERO)]]
        write_card(name, layers)
        if args.preview:
            preview(name, layers, [d for _, d in docs['scenery']], design['page'])

    if not args.designs:  # the default design's art comes from generate.py
        write_card('dusk', [(PUBLIC / 'img' / 'hero' / f'{file}.svg').read_text(encoding='utf-8') for file in HERO])


if __name__ == '__main__':
    main()

"""The maps behind "Prehľad účtu" on /marche in the switchable designs (docs/dizajny.md; the original's is war_map.py):

  fjord  a sea chart: islands with depth lines, bearings from a compass rose, longships on a dotted course
  oasis  a caravan map: dunes, an oasis road between domed towns, an eight-pointed star
  jade   an ink landscape: limestone peaks, a wide river, pagodas, clouds and a seal
  siege  a siege plan: a star fort, trenches, arrows of the assault, trebuchets and embers
  throne    a page of an illuminated atlas: castles and towns, roads, heraldic shields, a rose window as the compass
  moonlit   a chart of the night sky: constellations, the phases of the moon, a castle on its crag
  wildwood  a map of the forest: clumps of trees, a stream, ruins, a stone circle, the trail of a stag

All quiet – one accent colour at a low opacity on the design's page colour, darker at the edges, so the cards stay
readable. Written to frontend/public/img/designs/<id>/map.svg. Run in the artgen image (tools/background):
docker run --rm -v "$PWD:/work" -w /work --entrypoint python kd1035-artgen tools/overview/maps.py"""

import math
import random
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / 'tools' / 'background'))

from designs import SOOT, WOOD, arch, camel, cypress_pine, karst, longship, minaret, onion, pagoda, palm, trebuchet  # noqa: E402
from generate import merlons, pine, rect  # noqa: E402
from medieval import bat, crag, crown_mark, fern, gothic, lily, spire, stag  # noqa: E402
from war_map import H, W, closed_curve, compass, f, hill, open_curve  # noqa: E402

OUT = ROOT / 'frontend' / 'public' / 'img' / 'designs'


def stroke(d, color, opacity, width=1.3, extra=''):
    return f'<path d="{d}" fill="none" stroke="{color}" stroke-opacity="{opacity}" stroke-width="{width}" stroke-linecap="round" stroke-linejoin="round"{extra}/>'


def fill(d, color, opacity):
    return f'<path d="{d}" fill="{color}" fill-opacity="{opacity}"/>'


def dotted(points, color, opacity, width=2.4, dash='2 10'):
    return stroke(open_curve(points), color, opacity, width, f' stroke-dasharray="{dash}"')


def land(rng, cx, cy, radius, stretch=0.7, wobble=0.2):
    """the outline of an island or a hill as points"""
    k = 22
    parts = [(rng.uniform(0.3, 1) * wobble / (j + 1), j + 2, rng.uniform(0, math.tau)) for j in range(5)]
    out = []
    for i in range(k):
        a = math.tau * i / k
        r = radius * (1 + sum(amp * math.sin(n * a + ph) for amp, n, ph in parts))
        out.append((cx + math.cos(a) * r, cy + math.sin(a) * r * stretch))
    return out


def grown(points, by):
    """the outline moved outwards – depth lines around an island"""
    cx, cy = sum(p[0] for p in points) / len(points), sum(p[1] for p in points) / len(points)
    out = []
    for x, y in points:
        d = math.hypot(x - cx, y - cy)
        out.append((x + (x - cx) / d * by, y + (y - cy) / d * by))
    return out


def sheet(name, top, bottom, body, defs=''):
    """the page colours below, the map, darker edges and a darker top above it"""
    head = (
        f'<linearGradient id="base" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="{top}"/><stop offset="1" stop-color="{bottom}"/></linearGradient>'
        f'<radialGradient id="edge" cx="0.5" cy="0.5" r="0.78"><stop offset="0.5" stop-color="{bottom}" stop-opacity="0"/><stop offset="1" stop-color="{bottom}" stop-opacity="0.8"/></radialGradient>'
        f'<linearGradient id="top" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="{bottom}" stop-opacity="0.85"/><stop offset="0.18" stop-color="{bottom}" stop-opacity="0"/></linearGradient>'
    )
    full = f'<rect width="{W}" height="{H}" fill="url(#%s)"/>'
    out = (
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" preserveAspectRatio="xMidYMid slice">'
        f'<defs>{head}{defs}</defs>{full % "base"}{body}{full % "edge"}{full % "top"}</svg>'
    )
    (OUT / name).mkdir(parents=True, exist_ok=True)
    (OUT / name / 'map.svg').write_text(out, encoding='utf-8', newline='\n')
    print(f'{name}/map.svg: {len(out) // 1024} kB')


def fjord():
    rng = random.Random(11)
    ice, green, shore = '#7ec8e0', '#3aa98f', '#1b3a48'
    body = ''
    # bearings from the rose, bottom left, across the whole chart
    rose = (170, 850)
    rays = ''.join(
        f'M{rose[0]},{rose[1]} L{f(rose[0] + math.cos(a) * 2300)},{f(rose[1] + math.sin(a) * 2300)} '
        for a in (math.tau * i / 32 for i in range(32))
    )
    body += stroke(rays, ice, 0.05, 1)
    islands = [(120, 210, 190, 0.8), (560, 640, 95, 0.7), (980, 250, 120, 0.55), (1310, 830, 130, 0.6), (1840, 300, 230, 1.0),
               (1770, 960, 170, 0.6), (720, 1010, 120, 0.5), (1450, 420, 60, 0.8)]
    for cx, cy, r, st in islands:
        coast = land(rng, cx, cy, r, st, 0.26)
        for i, by in enumerate((44, 30, 16)):
            body += stroke(closed_curve(grown(coast, by)), ice, (0.05, 0.08, 0.11)[i], 1.2, ' stroke-dasharray="7 6"' if i == 0 else '')
        body += fill(closed_curve(coast), shore, 0.75) + stroke(closed_curve(coast), ice, 0.26, 1.6)
        for i, by in enumerate((-r * 0.3, -r * 0.55)):
            body += stroke(closed_curve(grown(coast, by)), green, 0.16 + i * 0.06, 1.2)
    # small waves on the open sea
    for x, y in ((330, 470), (420, 890), (800, 520), (1130, 560), (1210, 130), (1560, 640), (1080, 960), (640, 150), (1600, 120), (300, 700)):
        for k in range(3):
            body += stroke(f'M{x + k * 34 - 17 * (k == 1)},{y + (k == 1) * 14} q8,-9 16,0 q8,9 16,0', ice, 0.16, 1.5)
    # courses and the ships on them
    body += dotted([(250, 260), (480, 380), (760, 420), (980, 330)], ice, 0.24)
    body += dotted([(980, 330), (1180, 480), (1290, 640), (1310, 760)], ice, 0.24)
    body += dotted([(560, 710), (820, 800), (1150, 850)], ice, 0.24)
    body += dotted([(1430, 830), (1580, 760), (1690, 560), (1740, 440)], ice, 0.24)
    for x, y, s in ((760, 440, 0.5), (1600, 750, 0.44), (430, 370, 0.34)):
        body += f'<g opacity="0.34">{longship(x, y, s).replace(WOOD, "#8fa9b3")}</g>'
    body += f'<g fill="{ice}" fill-opacity="0.13" stroke="{ice}" stroke-opacity="0.24" stroke-width="1.5">{compass(*rose, 84)}</g>'
    sheet('fjord', '#0f2430', '#0a141c', body)


def oasis():
    rng = random.Random(23)
    sand, plum, teal = '#f4b05c', '#3a1f3e', '#2e929a'
    body = ''
    # dunes: long crests, each with a shaded lee side and wind ripples
    for row, y in enumerate((150, 330, 520, 720, 910, 1060)):
        x = -120 + (row % 2) * 130
        while x < W + 60:
            w, h = rng.uniform(300, 460), rng.uniform(38, 66)
            crest = f'M{f(x)},{f(y)} C{f(x + w * 0.28)},{f(y - h * 0.3)} {f(x + w * 0.42)},{f(y - h)} {f(x + w * 0.6)},{f(y - h)}'
            body += fill(f'{crest} C{f(x + w * 0.66)},{f(y - h * 0.3)} {f(x + w * 0.8)},{f(y - h * 0.1)} {f(x + w)},{f(y)} Q{f(x + w * 0.5)},{f(y + 16)} {f(x)},{f(y)} Z', plum, 0.55)
            body += stroke(f'{crest} C{f(x + w * 0.7)},{f(y - h * 0.86)} {f(x + w * 0.86)},{f(y - h * 0.16)} {f(x + w)},{f(y)}', sand, 0.2, 1.6)
            for i in range(3):
                t = 0.3 + i * 0.12
                body += stroke(f'M{f(x + w * t)},{f(y + 2 - i * 3)} q{f(w * 0.1)},{f(-h * 0.26)} {f(w * 0.24)},{f(-h * 0.36)}', sand, 0.09, 1.2)
            x += w * rng.uniform(1.06, 1.3)
    # the road of the caravans between the towns, a camel train on it
    road = [(150, 860), (400, 780), (640, 600), (900, 560), (1150, 640), (1420, 560), (1610, 380), (1780, 250)]
    body += dotted(road, sand, 0.34, 3, '2 12')
    body += ''.join(fill(camel(x, y, 0.5), sand, 0.3) for x, y in ((716, 580), (764, 570), (812, 562)))
    for x, y, s in ((160, 830, 1.0), (1185, 620, 0.8), (1770, 232, 1.1)):
        towers = [minaret(x + dx * s, y, 9 * s, 74 * s) for dx in (-46, 46)]
        walls = f'M{f(x - 34 * s)},{f(y)} v{f(-26 * s)} h{f(68 * s)} v{f(26 * s)} Z ' + ''.join(t for t, _ in towers)
        body += fill(walls, sand, 0.2) + fill(onion(x, y - 26 * s, 27 * s) + ''.join(c for _, c in towers), sand, 0.32)
        body += fill(arch(x - 8 * s, y, 16 * s, 20 * s), plum, 0.9)
    # oases: water, palms
    for x, y, s in ((470, 330, 1.0), (1500, 860, 1.15), (900, 960, 0.8)):
        body += f'<ellipse cx="{x}" cy="{y}" rx="{f(74 * s)}" ry="{f(20 * s)}" fill="{teal}" fill-opacity="0.3" stroke="{teal}" stroke-opacity="0.6" stroke-width="1.5"/>'
        body += fill(''.join(palm(rng, x + dx * s, y + dy * s, h * s, lean) for dx, dy, h, lean in ((-62, 0, 92, -0.12), (-34, -10, 70, 0.1), (66, 4, 84, 0.16))), teal, 0.42)
    # the eight-pointed star, bottom right
    cx, cy = 1770, 720
    for r, op in ((86, 0.24), (62, 0.18)):
        for turn in (0, math.pi / 4):
            pts = [(cx + math.cos(turn + math.pi / 4 + math.pi / 2 * i) * r, cy + math.sin(turn + math.pi / 4 + math.pi / 2 * i) * r) for i in range(4)]
            body += stroke('M' + ' L'.join(f'{f(px)},{f(py)}' for px, py in pts) + ' Z', sand, op, 1.6)
    body += f'<circle cx="{cx}" cy="{cy}" r="104" fill="none" stroke="{sand}" stroke-opacity="0.18" stroke-width="1.4"/><circle cx="{cx}" cy="{cy}" r="18" fill="{sand}" fill-opacity="0.2"/>'
    sheet('oasis', '#2a1630', '#1a0f1c', body)


def cloud_mark(x, y, s, color, opacity):
    """a curled cloud of the ink paintings"""
    d = (
        f'M{f(x)},{f(y)} h{f(150 * s)} M{f(x + 26 * s)},{f(y)} c{f(-22 * s)},{f(-4 * s)} {f(-20 * s)},{f(-34 * s)} {f(4 * s)},{f(-32 * s)} '
        f'c{f(6 * s)},{f(-34 * s)} {f(58 * s)},{f(-34 * s)} {f(60 * s)},{f(0)} c{f(0)},{f(16 * s)} {f(-26 * s)},{f(18 * s)} {f(-28 * s)},{f(4 * s)} '
        f'M{f(x + 90 * s)},{f(y - 30 * s)} c{f(24 * s)},{f(-14 * s)} {f(48 * s)},{f(8 * s)} {f(34 * s)},{f(30 * s)} M{f(x + 40 * s)},{f(y + 12 * s)} h{f(140 * s)}'
    )
    return stroke(d, color, opacity, 1.8)


def jade():
    rng = random.Random(37)
    ink, gold, mist, seal = '#2c5346', '#d6b876', '#9cc7ae', '#c8452f'
    body = ''
    defs = f'<linearGradient id="peak" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="{ink}" stop-opacity="0.9"/><stop offset="1" stop-color="{ink}" stop-opacity="0"/></linearGradient>'
    # rows of limestone peaks fading into the mist at their feet
    rows = [
        (330, [(90, 150, 120), (260, 90, 100), (420, 190, 90), (1330, 170, 90), (1500, 80, 120), (1690, 140, 110), (1860, 60, 130)]),
        (690, [(60, 440, 130), (250, 500, 90), (620, 470, 90), (760, 540, 70), (1180, 500, 90), (1700, 430, 130), (1880, 500, 100)]),
        (1080, [(150, 820, 120), (330, 890, 100), (960, 850, 100), (1130, 900, 80), (1560, 800, 130), (1760, 870, 100)]),
    ]
    for base, peaks in rows:
        for x, top, half in peaks:
            d = karst(rng, x, top, base, half)
            body += f'<path d="{d}" fill="url(#peak)"/>' + stroke(d.replace(' Z', ''), mist, 0.17, 1.6)
            # brush strokes down the face
            for i in range(4):
                sx = x + rng.uniform(-0.34, 0.34) * half
                sy = top + (base - top) * rng.uniform(0.12, 0.3)
                body += stroke(f'M{f(sx)},{f(sy)} q{f(rng.uniform(-9, 9))},{f((base - top) * 0.13)} {f(rng.uniform(-6, 6))},{f((base - top) * rng.uniform(0.2, 0.34))}', mist, 0.12, 1.5)
    # the river, a double line with ripples
    river = [(-40, 400), (300, 380), (640, 330), (900, 400), (980, 560), (880, 740), (1100, 790), (1420, 700), (1700, 740), (1980, 690)]
    body += stroke(open_curve(river), mist, 0.09, 58) + stroke(open_curve(river), '#0f1f19', 0.95, 54)
    for x, y in ((420, 360), (690, 334), (950, 490), (905, 660), (1200, 768), (1500, 704), (1760, 736), (120, 392)):
        body += stroke(f'M{x},{y} q14,-7 28,0 t28,0 M{x + 18},{y + 11} q12,-6 24,0', mist, 0.24, 1.5)
    # a fishing boat
    body += fill('M906,566 q34,20 74,0 l-8,14 h-56 Z M936,564 v-22 h22 v22 Z M930,543 q17,-14 34,0 Z', gold, 0.42)
    # pagodas and pines
    for x, y, s, tiers in ((560, 300, 0.42, 5), (1420, 640, 0.5, 5), (470, 1010, 0.4, 3)):
        walls, roofs, _ = pagoda(x, y, tiers, 190, s)
        body += fill(walls, gold, 0.16) + fill(roofs, gold, 0.36)
    for x, y, s, flip in ((840, 250, 0.42, 1), (1260, 1000, 0.5, -1), (380, 640, 0.4, 1), (1600, 330, 0.36, -1)):
        body += fill(cypress_pine(x, y, s, flip), '#7fb596', 0.26)
    for x, y, s in ((960, 180, 0.9), (150, 600, 0.8), (1380, 420, 0.8), (680, 960, 0.9), (1640, 1010, 0.8)):
        body += cloud_mark(x, y, s, gold, 0.24)
    # the painter's seal
    body += f'<g transform="translate(1806 560) rotate(-3)"><rect width="58" height="58" rx="5" fill="{seal}" fill-opacity="0.42"/><path d="M13,13 h32 v32 h-32 Z M13,29 h32 M29,13 v32 M21,21 h16 v16 h-16 Z" fill="none" stroke="#0b1512" stroke-width="3" stroke-opacity="0.8"/></g>'
    sheet('jade', '#13261f', '#0b1512', body, defs)


def star_fort(cx, cy, r, turn, tip=1.34):
    """the plan of a five-sided bastion fort"""
    pts = []
    for i in range(5):
        a = turn + math.tau * i / 5
        # the straight wall ends in the neck of an arrowhead bastion
        for da, k in ((-0.2, 0.85), (-0.27, 1.04), (0, tip), (0.27, 1.04), (0.2, 0.85)):
            pts.append((cx + math.cos(a + da) * r * k, cy + math.sin(a + da) * r * k))
    return 'M' + ' L'.join(f'{f(x)},{f(y)}' for x, y in pts) + ' Z'


def arrow(points, width, color, opacity):
    """a broad arrow of the assault along a curve, thin at its tail"""
    (x0, y0), (x1, y1), (x2, y2) = points

    def at(t):
        x = (1 - t) ** 2 * x0 + 2 * (1 - t) * t * x1 + t * t * x2
        y = (1 - t) ** 2 * y0 + 2 * (1 - t) * t * y1 + t * t * y2
        dx, dy = 2 * (1 - t) * (x1 - x0) + 2 * t * (x2 - x1), 2 * (1 - t) * (y1 - y0) + 2 * t * (y2 - y1)
        n = math.hypot(dx, dy)
        return x, y, -dy / n, dx / n

    left, right = [], []
    for i in range(13):
        t = i / 12 * 0.84
        x, y, nx, ny = at(t)
        w = width * (0.14 + 0.36 * t / 0.84)
        left.append((x + nx * w, y + ny * w))
        right.append((x - nx * w, y - ny * w))
    x, y, nx, ny = at(0.84)
    head = [(x + nx * width, y + ny * width), (x2, y2), (x - nx * width, y - ny * width)]
    pts = left + head + right[::-1]
    d = 'M' + ' L'.join(f'{f(px)},{f(py)}' for px, py in pts) + ' Z'
    return fill(d, color, opacity) + stroke(d, color, opacity * 1.6, 1.4)


def siege():
    rng = random.Random(53)
    ember, ash, blood = '#ff9248', '#b79a86', '#aa421c'
    body = stroke(''.join(f'M{x},0 V{H} ' for x in range(60, W, 120)) + ''.join(f'M0,{y} H{W} ' for y in range(60, H, 120)), ash, 0.05, 1)
    body += f'<g fill="none" stroke="{ash}" stroke-width="1.3">' + ''.join(hill(rng, *h) for h in ((150, 200, 190, 6), (1790, 180, 180, 6), (1660, 980, 200, 6), (560, 1010, 150, 5), (780, 90, 110, 4))) + '</g>'
    # the fortress in the middle of the plan: ditch, walls, keep
    cx, cy = 960, 520
    body += stroke(star_fort(cx, cy, 256, -1.57), ash, 0.14, 1.4, ' stroke-dasharray="10 7"')
    body += fill(star_fort(cx, cy, 214, -1.57), '#2c211c', 0.9) + stroke(star_fort(cx, cy, 214, -1.57), ember, 0.3, 3) + stroke(star_fort(cx, cy, 186, -1.57), ember, 0.16, 1.4)
    body += f'<g fill="{ember}" fill-opacity="0.12" stroke="{ember}" stroke-opacity="0.3" stroke-width="1.6">' + ''.join(
        f'<rect x="{x}" y="{y}" width="{w}" height="{h}"/>' for x, y, w, h in ((912, 470, 96, 96), (840, 430, 40, 56), (1044, 440, 46, 40), (858, 590, 54, 34), (1036, 580, 40, 58))) + '</g>'
    # trenches zigzagging to the walls
    for start, dx, dy in (((330, 760), 74, -26), ((1560, 330), -70, 24), ((1330, 960), -44, -40)):
        x, y = start
        d = f'M{x},{y}'
        for i in range(7):
            x, y = x + dx * (1.1 if i % 2 else 0.35), y + dy * (0.3 if i % 2 else 1.9)
            d += f' L{f(x)},{f(y)}'
        body += stroke(d, ash, 0.13, 9) + stroke(d, '#14100e', 0.9, 5) + stroke(d, ash, 0.26, 1.2, ' stroke-dasharray="4 5"')
    # the assault
    for pts, w in ((((250, 420), (480, 360), (690, 470)), 40), (((1700, 640), (1480, 720), (1240, 610)), 44), (((880, 1050), (900, 920), (950, 800)), 34)):
        body += arrow(pts, w, blood, 0.34)
    # batteries, with the arcs of their shots
    for x, y, s, flip, tx, ty in ((300, 640, 0.42, 1, 800, 420), (1640, 480, 0.42, -1, 1140, 440), (1180, 1000, 0.38, -1, 1010, 700)):
        body += f'<g opacity="0.42">{trebuchet(x, y, s, flip).replace(SOOT, ash)}</g>'
        body += stroke(f'M{x},{f(y - 140 * s)} Q{f((x + tx) / 2)},{f(min(y, ty) - 190)} {tx},{ty}', ember, 0.24, 2, ' stroke-dasharray="3 11"')
        body += stroke(f'M{tx - 12},{ty - 12} l24,24 m0,-24 l-24,24', ember, 0.55, 3)
    # embers on the parchment
    for _ in range(70):
        body += f'<circle cx="{f(rng.uniform(0, W))}" cy="{f(rng.uniform(80, H))}" r="{rng.choice([1.2, 1.6, 2.2])}" fill="{ember}" fill-opacity="{rng.uniform(0.16, 0.5):.2f}"/>'
    sheet('siege', '#241a15', '#14100e', body)


def castle_mark(x, y, s, color, opacity):
    """a little castle of the old maps"""
    walls = rect(x - 30 * s, y - 26 * s, 60 * s, 26 * s) + merlons(x - 30 * s, y - 26 * s, 60 * s, 7 * s, 5 * s, 6 * s)
    roofs = ''
    for dx, w, h, roof in ((-32, 15, 46, 22), (32, 15, 42, 20), (0, 20, 62, 30)):
        a, b = spire(x + dx * s, y, w * s, h * s, roof * s)
        walls += a
        roofs += b
    return fill(walls, color, opacity * 0.6) + fill(roofs, color, opacity) + fill(gothic(x - 7 * s, y, 14 * s, 18 * s, 0.5), '#000', 0.5)


def shield_mark(x, y, s, color, opacity, mark):
    outline = f'M{f(x - 30 * s)},{f(y - 36 * s)} h{f(60 * s)} v{f(34 * s)} C{f(x + 30 * s)},{f(y + 22 * s)} {f(x + 10 * s)},{f(y + 36 * s)} {f(x)},{f(y + 44 * s)} C{f(x - 10 * s)},{f(y + 36 * s)} {f(x - 30 * s)},{f(y + 22 * s)} {f(x - 30 * s)},{f(y - 2 * s)} Z'
    return fill(outline, color, opacity * 0.35) + stroke(outline, color, opacity * 1.2, 1.8) + fill(mark(x, y + 10 * s, 1.4 * s), color, opacity)


def throne():
    rng = random.Random(61)
    gold, rose, blue = '#e8b765', '#c8323c', '#5a7ed0'
    body = ''
    # meadows and hills in rows, a river
    for x, y, w in ((rng.uniform(40, W - 40), rng.uniform(120, H - 40), rng.uniform(50, 110)) for _ in range(54)):
        body += stroke(f'M{f(x - w / 2)},{f(y)} q{f(w * 0.26)},{f(-w * 0.34)} {f(w * 0.52)},0 M{f(x + w * 0.06)},{f(y - w * 0.09)} q{f(w * 0.2)},{f(-w * 0.2)} {f(w * 0.4)},{f(w * 0.09)}', gold, 0.09, 1.5)
    river = [(-40, 640), (240, 600), (470, 700), (760, 640), (980, 740), (1300, 690), (1540, 790), (1980, 740)]
    body += stroke(open_curve(river), blue, 0.16, 46) + stroke(open_curve(river), '#1a0c12', 0.92, 41) + stroke(open_curve([(x, y + 6) for x, y in river]), blue, 0.16, 1.4, ' stroke-dasharray="26 18"')
    towns = [(230, 400, 1.15), (610, 250, 0.9), (930, 470, 1.5), (1330, 300, 1.05), (1690, 480, 1.2), (420, 930, 1.05), (1120, 960, 0.95), (1560, 1000, 1.15)]
    for i, j in ((0, 1), (1, 2), (2, 3), (3, 4), (0, 5), (5, 6), (6, 7), (4, 7), (2, 6)):
        (x0, y0, _), (x1, y1, _) = towns[i], towns[j]
        body += dotted([(x0, y0 + 10), ((x0 * 2 + x1) / 3 + 20, (y0 * 2 + y1) / 3 + 34), ((x0 + x1 * 2) / 3 - 20, (y0 + y1 * 2) / 3 + 6), (x1, y1 + 10)], gold, 0.24, 2.6, '9 9')
    body += ''.join(castle_mark(x, y, s, gold, 0.32) for x, y, s in towns)
    for x, y, s, mark, c in ((720, 860, 1.0, crown_mark, rose), (1480, 160, 1.0, lily, blue), (60, 220, 1.0, lily, rose), (1840, 250, 1.1, crown_mark, blue)):
        body += shield_mark(x, y, s, c, 0.5, mark)
    # a rose window for the compass
    cx, cy = 150, 850
    for n, r0, r1 in ((16, 74, 116), (8, 26, 68)):
        for i in range(n):
            a, h = math.tau * i / n, math.pi / n * 0.8
            p = lambda ang, rad: f'{f(cx + math.sin(ang) * rad)},{f(cy - math.cos(ang) * rad)}'  # noqa: E731, B023
            petal = f'M{p(a - h, r0)} L{p(a - h, r1 * 0.9)} Q{p(a, r1 * 1.06)} {p(a + h, r1 * 0.9)} L{p(a + h, r0)} Z'
            body += fill(petal, (rose, blue, gold)[i % 3], 0.26) + stroke(petal, gold, 0.26, 1.2)
    body += f'<circle cx="{cx}" cy="{cy}" r="126" fill="none" stroke="{gold}" stroke-opacity="0.3" stroke-width="2"/><circle cx="{cx}" cy="{cy}" r="17" fill="{gold}" fill-opacity="0.34"/>'
    # the illuminated frame: a double line with leaves in the corners
    body += stroke(f'M26,26 H{W - 26} V{H - 26} H26 Z M36,36 H{W - 36} V{H - 36} H36 Z', gold, 0.2, 1.6)
    sheet('throne', '#2a121a', '#150a0e', body)


def moonlit():
    rng = random.Random(71)
    lilac, warm = '#b9b4ee', '#ffcf8a'
    body = ''.join(f'<circle cx="{f(rng.uniform(0, W))}" cy="{f(rng.uniform(0, H))}" r="{rng.choice([0.9, 1.2, 1.6, 2.2])}" fill="{lilac}" fill-opacity="{rng.uniform(0.14, 0.5):.2f}"/>' for _ in range(260))
    # the great circle of the chart with its degrees
    cx, cy = 960, 560
    for r, o in ((500, 0.16), (484, 0.1), (330, 0.12), (170, 0.1)):
        body += f'<circle cx="{cx}" cy="{cy}" r="{r}" fill="none" stroke="{lilac}" stroke-opacity="{o}" stroke-width="1.5"/>'
    body += stroke(''.join(f'M{f(cx + math.cos(a) * 484)},{f(cy + math.sin(a) * 484)} L{f(cx + math.cos(a) * (500 if i % 6 else 512))},{f(cy + math.sin(a) * (500 if i % 6 else 512))} ' for i, a in ((i, math.tau * i / 120) for i in range(120))), lilac, 0.24, 1.4)
    body += stroke(''.join(f'M{f(cx + math.cos(a) * 170)},{f(cy + math.sin(a) * 170)} L{f(cx + math.cos(a) * 484)},{f(cy + math.sin(a) * 484)} ' for a in (math.tau * i / 12 for i in range(12))), lilac, 0.07, 1.2)
    # constellations: a crown, a sword, a horse, a dragon, a tower
    figures = [
        [(300, 300), (330, 200), (390, 262), (440, 176), (492, 256), (556, 190), (586, 296), (300, 300)],
        [(1500, 150), (1540, 250), (1580, 350), (1622, 452)],
        [(1476, 292), (1540, 250), (1600, 232)],
        [(180, 700), (250, 640), (330, 660), (400, 620), (440, 560), (500, 580), (470, 630), (410, 660), (420, 760), (350, 720), (260, 730), (240, 820)],
        [(1380, 860), (1460, 800), (1540, 850), (1620, 790), (1700, 830), (1760, 760), (1820, 780), (1800, 700)],
    ]
    for pts in figures:
        body += stroke('M' + ' L'.join(f'{x},{y}' for x, y in pts), lilac, 0.24, 1.5)
        body += ''.join(f'<circle cx="{x}" cy="{y}" r="10" fill="{lilac}" fill-opacity="0.08"/><path d="M{x},{y - 7} Q{x},{y} {x + 7},{y} Q{x},{y} {x},{y + 7} Q{x},{y} {x - 7},{y} Q{x},{y} {x},{y - 7} Z" fill="#f4efff" fill-opacity="0.62"/>' for x, y in set(pts))
    # the phases of the moon along the middle circle
    for i in range(8):
        a = math.tau * i / 8 - math.pi / 2
        x, y, r = cx + math.cos(a) * 330, cy + math.sin(a) * 330, 24
        k = (4 - i) / 4  # 1 = new … -1 past full
        body += f'<circle cx="{f(x)}" cy="{f(y)}" r="{r}" fill="#14122a" stroke="{lilac}" stroke-opacity="0.34" stroke-width="1.5"/>'
        if i == 4:
            body += f'<circle cx="{f(x)}" cy="{f(y)}" r="{r}" fill="{lilac}" fill-opacity="0.5"/>'
        elif i:
            side = 1 if i < 4 else 0
            bend = abs(k) if i < 4 else abs(k)
            inner = int((bend < 0.5) == bool(side))
            body += f'<path d="M{f(x)},{f(y - r)} A{r},{r} 0 0 {side} {f(x)},{f(y + r)} A{f(max(0.1, r * abs(1 - 2 * bend)))},{r} 0 0 {inner if bend != 0.5 else side} {f(x)},{f(y - r)} Z" fill="{lilac}" fill-opacity="0.46"/>'
    # a castle on its crag, bottom left; mountains; bats
    for x, top, half in ((90, 900, 190), (330, 960, 170), (1650, 940, 190), (1850, 890, 200)):
        outline, left, right, spine = crag(rng, x, top, H + 10, half)
        body += fill(outline, '#3b3470', 0.55) + stroke('M' + ' L'.join(f'{f(px)},{f(py)}' for px, py in list(reversed(left)) + [(x, top)] + right), lilac, 0.24, 1.5)
    body += castle_mark(200, 936, 1.5, lilac, 0.42).replace('#000', '#ffcf8a')
    body += fill(''.join(bat(x, y, s, 8) for x, y, s in ((1180, 210, 0.8), (1250, 170, 0.55), (700, 930, 0.6), (1300, 960, 0.7))), lilac, 0.24)
    body += f'<circle cx="{cx}" cy="{cy}" r="44" fill="{warm}" fill-opacity="0.12" stroke="{warm}" stroke-opacity="0.3" stroke-width="1.5"/>' + stroke(''.join(f'M{f(cx + math.cos(a) * 52)},{f(cy + math.sin(a) * 52)} L{f(cx + math.cos(a) * (84 if i % 2 else 66))},{f(cy + math.sin(a) * (84 if i % 2 else 66))} ' for i, a in ((i, math.tau * i / 16) for i in range(16))), warm, 0.28, 2)
    sheet('moonlit', '#1b1838', '#0d0c1a', body)


def tree_mark(rng, x, y, s):
    """a round-headed tree of the old maps"""
    return f'M{f(x - 15 * s)},{f(y - 12 * s)} c{f(-13 * s)},{f(-6 * s)} {f(-9 * s)},{f(-24 * s)} {f(3 * s)},{f(-21 * s)} c{f(3 * s)},{f(-15 * s)} {f(23 * s)},{f(-14 * s)} {f(24 * s)},{f(1 * s)} c{f(13 * s)},{f(-1 * s)} {f(14 * s)},{f(17 * s)} {f(2 * s)},{f(20 * s)} Z M{f(x - 2.4 * s)},{f(y - 12 * s)} h{f(4.8 * s)} v{f(12 * s)} h{f(-4.8 * s)} Z '


def wildwood():
    rng = random.Random(83)
    moss, leaf, warm, water = '#c9d36b', '#6f9a4a', '#e0a25a', '#7fc0a8'
    body = ''
    stream = [(1980, 160), (1700, 230), (1480, 190), (1280, 330), (1060, 420), (980, 600), (760, 680), (600, 820), (360, 860), (-40, 960)]
    clear = [(1140, 570, 170), (300, 330, 130), (1600, 800, 160), (1330, 960, 90), (640, 250, 100), (180, 830, 110)]

    def free(x, y):
        if any(math.hypot(x - cx, (y - cy) * 1.3) < r for cx, cy, r in clear):
            return False
        return all(math.hypot(x - sx, y - sy) > 60 for (ax, ay), (bx, by) in zip(stream, stream[1:]) for sx, sy in ((ax + (bx - ax) * k / 6, ay + (by - ay) * k / 6) for k in range(7)))

    trees = sorted(((rng.uniform(-10, W + 10), rng.uniform(60, H + 30)) for _ in range(900)), key=lambda q: q[1])
    placed = []
    for x, y in trees:
        if free(x, y) and all(abs(x - a) > 34 or abs(y - b) > 22 for a, b in placed[-60:]):
            placed.append((x, y))
            shape = pine(rng, x, y, rng.uniform(40, 56)) if rng.random() < 0.3 else tree_mark(rng, x, y, rng.uniform(0.85, 1.25))
            body += fill(shape, '#263b1e', 0.95) + stroke(shape, leaf, 0.32, 1.3)
    body += stroke(open_curve(stream), water, 0.24, 26) + stroke(open_curve(stream), '#12201a', 0.95, 22)
    body += stroke(''.join(f'M{f(x)},{f(y)} q9,-5 18,0 t18,0 ' for (ax, ay), (bx, by) in zip(stream, stream[1:]) for x, y in (((ax + bx) / 2 - 14, (ay + by) / 2),)), water, 0.5, 1.6)
    # the ruin in the great clearing, a bridge
    x, y = 1150, 606
    ruin = f'M{x - 26},{y} v-120 l8,-12 l10,9 l10,-22 l12,13 l12,-8 l10,20 V{y} Z M{x - 130},{y} v-46 l12,-12 l12,8 l14,-28 l30,-16 l26,26 l10,-5 V{y} Z ' + rect(x + 30, y - 38, 92, 38) + merlons(x + 30, y - 38, 92, 9, 7, 8)
    body += fill(ruin, moss, 0.2) + stroke(ruin, moss, 0.5, 1.6) + fill(gothic(x - 98, y - 4, 34, 58, 0.5) + gothic(x + 64, y, 22, 28, 0.5), '#10160e', 0.95)
    body += fill('M976,520 q42,-30 84,0 v15 h-15 q-27,-20 -54,0 h-15 Z', moss, 0.44)
    # the stone circle, tents, a lone tower
    for i in range(9):
        a = math.tau * i / 9
        sx, sy = 1600 + math.cos(a) * 96, 800 + math.sin(a) * 50
        h = 34 + 10 * math.sin(a)
        body += fill(f'M{f(sx - 8)},{f(sy)} l2,{f(-h)} q6,-7 12,0 l3,{f(h)} Z', moss, 0.42)
    for tx, ty in ((250, 340), (306, 366), (352, 334)):
        body += fill(f'M{tx},{ty - 44} L{tx - 28},{ty} h56 Z', warm, 0.36) + fill(f'M{tx},{ty - 28} L{tx - 8},{ty} h16 Z', '#10160e', 0.9)
    body += castle_mark(640, 270, 1.1, moss, 0.4)
    # the trail of the stag
    trail = [(300, 400), (470, 470), (690, 480), (860, 610), (1100, 660), (1290, 710), (1470, 790)]
    body += dotted(trail, warm, 0.5, 3, '3 13')
    deer, horn = stag(1330, 990, 0.62)
    body += fill(deer, moss, 0.44) + stroke(horn, moss, 0.5, 2.4)
    for fx, fy in ((150, 860), (196, 872), (232, 852)):
        body += fill(fern(rng, fx, fy, 60, rng.choice([-1, 1])), leaf, 0.42)
    body += f'<g fill="{moss}" fill-opacity="0.13" stroke="{moss}" stroke-opacity="0.3" stroke-width="1.5">{compass(1790, 560, 76)}</g>'
    sheet('wildwood', '#1c2a17', '#0e140d', body)


if __name__ == '__main__':
    worlds = {'fjord': fjord, 'oasis': oasis, 'jade': jade, 'siege': siege, 'throne': throne, 'moonlit': moonlit, 'wildwood': wildwood}
    for design in sys.argv[1:] or worlds:
        worlds[design]()

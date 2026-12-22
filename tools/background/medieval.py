"""Three medieval worlds of the switchable designs (docs/dizajny.md; Gether 22. 12. 2026: "komplexnejšie … univerzálne,
nie ku krajine, skôr medieval alebo hrady"):

  throne    inside a gothic hall: ribbed vault, stained glass, banners, the throne at the end of a carpet
  moonlit   a many-towered castle on a crag before a huge moon, a long stone bridge over the lake
  wildwood  an old forest: sun through the crowns, an overgrown ruin with a waterfall, a stag

The same layers as the other designs; designs.py writes them (its docstring has the command).
"""

import math

from designs import SIDES, TOWER_X, edge, edge_spots, lights, line, path, spot, stars
from generate import CX, H, NH, NW, W, close_down, close_night, cone, f, merlons, nsvg, pine, poly, rect, rgrad, smooth, svg, vgrad

# =============================================================== throne – one-point perspective of a gothic hall

HY, EYE, F = 960, 1.7, 1000  # horizon, eye height and focal length of the hall
NAVE, SPRING, CROWN = 6.2, 8.5, 14.5  # half width, height of the capitals, height of the vault
BAYS = [4.6, 6.2, 8.2, 10.8, 14, 17.8, 22]
GOLD, RUBY = '#e8b765', '#8f1f2f'
GLASS = ['#c8323c', '#2f5fc4', '#e8a53a', '#2f8f6a', '#7a3fb0', '#d8622e', '#3f8fd0']


def at(x, y, z):
    """A point of the hall on the picture: x from the middle, y above the floor, z from the eye."""
    return CX + x * F / z, HY - (y - EYE) * F / z


def pts(*points):
    return 'M' + ' L'.join(f'{f(x)},{f(y)}' for x, y in points) + ' Z '


def gothic(x, y, w, h, spring=0.55):
    """Pointed arch standing on y (closed): straight up to `spring` of its height, then two arcs."""
    s = y - h * spring
    r = h * (1 - spring)
    return (
        f'M{f(x)},{f(y)} V{f(s)} C{f(x)},{f(s - r * 0.55)} {f(x + w * 0.28)},{f(y - h + r * 0.12)} {f(x + w / 2)},{f(y - h)} '
        f'C{f(x + w * 0.72)},{f(y - h + r * 0.12)} {f(x + w)},{f(s - r * 0.55)} {f(x + w)},{f(s)} V{f(y)} Z '
    )


def nave_arch(z, close=True):
    """The cross-section of the hall at z: walls and the pointed vault."""
    (x0, y0), (_, yb), (_, y1) = at(-NAVE, SPRING, z), at(0, 0, z), at(0, CROWN, z)
    x1, h = 2 * CX - x0, y0 - y1
    d = f'M{f(x0)},{f(yb)} V{f(y0)} ' if close else f'M{f(x0)},{f(y0)} '
    d += (
        f'C{f(x0)},{f(y0 - h * 0.55)} {f(CX + (x0 - CX) * 0.42)},{f(y1 + h * 0.12)} {CX},{f(y1)} '
        f'C{f(CX + (x1 - CX) * 0.42)},{f(y1 + h * 0.12)} {f(x1)},{f(y0 - h * 0.55)} {f(x1)},{f(y0)} '
    )
    return d + (f'V{f(yb)} Z' if close else '')


def mix(a, b, t):
    pa, pb = (tuple(int(c[i : i + 2], 16) for i in (1, 3, 5)) for c in (a, b))
    return '#' + ''.join(f'{round(x + (y - x) * t):02x}' for x, y in zip(pa, pb))


def glass(rng, x, y, w, h, gid, cell=15, dim=1.0):
    """A lancet of stained glass standing on y: coloured panes in lead, a medallion in the middle."""
    clip = f'<clipPath id="{gid}"><path d="{gothic(x, y, w, h, 0.66)}"/></clipPath>'
    panes = ''
    rows, cols = int(h / cell) + 2, int(w / cell) + 2
    for r in range(rows):
        for c in range(cols):
            px, py = x + c * cell + (cell / 2 if r % 2 else 0) - cell / 2, y - h + r * cell
            color = GLASS[(r // 3 + (c * 2 if r % 3 else c + 3)) % 3] if rng.random() < 0.6 else rng.choice(GLASS)
            panes += path(f'M{f(px)},{f(py - cell)} l{f(cell / 2)},{cell} l{f(-cell / 2)},{cell} l{f(-cell / 2)},{-cell} Z', color, f' fill-opacity="{rng.uniform(0.62, 1) * dim:.2f}"')
    cx = x + w / 2
    for k, my in enumerate((y - h * 0.24, y - h * 0.52)):
        petals = ''.join(
            f'M{f(cx)},{f(my)} C{f(cx + math.cos(a - 0.5) * w * 0.22)},{f(my + math.sin(a - 0.5) * w * 0.22)} {f(cx + math.cos(a - 0.3) * w * 0.3)},{f(my + math.sin(a - 0.3) * w * 0.3)} {f(cx + math.cos(a) * w * 0.29)},{f(my + math.sin(a) * w * 0.29)} '
            f'C{f(cx + math.cos(a + 0.3) * w * 0.3)},{f(my + math.sin(a + 0.3) * w * 0.3)} {f(cx + math.cos(a + 0.5) * w * 0.22)},{f(my + math.sin(a + 0.5) * w * 0.22)} {f(cx)},{f(my)} Z '
            for a in (math.tau * i / 6 for i in range(6))
        )
        panes += f'<circle cx="{f(cx)}" cy="{f(my)}" r="{f(w * 0.33)}" fill="{("#1f3f8f", "#8a1c2a")[k]}" stroke="#1a0a12" stroke-width="{f(max(1.2, w * 0.03))}"/>' + path(petals, ('#f0c060', '#ffd98a')[k]) + f'<circle cx="{f(cx)}" cy="{f(my)}" r="{f(w * 0.07)}" fill="#fff3cf"/>'
    lead = f'M{f(cx)},{f(y)} V{f(y - h)}' + ''.join(f' M{f(x)},{f(y - h * t)} h{f(w)}' for t in (0.12, 0.38, 0.66))
    return clip, f'<g clip-path="url(#{gid})"><rect x="{f(x)}" y="{f(y - h)}" width="{f(w)}" height="{f(h)}" fill="#1a0a12"/>{panes}<path d="{lead}" stroke="#1a0a12" stroke-width="3"/></g>'


def rose(rng, cx, cy, r, dim=1.0):
    """A rose window: petals in two rings around an eye."""
    body = f'<circle cx="{f(cx)}" cy="{f(cy)}" r="{f(r)}" fill="#1a0a12"/>'
    for n, inner, outer, wide in ((16, 0.6, 0.94, 0.84), (8, 0.22, 0.56, 0.86)):
        for i in range(n):
            a, half = math.tau * i / n, math.pi / n * wide
            p = lambda ang, rad: (cx + math.sin(ang) * r * rad, cy - math.cos(ang) * r * rad)  # noqa: E731
            (x0, y0), (x1, y1), (x2, y2), (x3, y3) = p(a - half, inner), p(a - half, outer * 0.93), p(a + half, outer * 0.93), p(a + half, inner)
            tx, ty = p(a, outer * 1.03)
            body += path(f'M{f(x0)},{f(y0)} L{f(x1)},{f(y1)} Q{f(tx)},{f(ty)} {f(x2)},{f(y2)} L{f(x3)},{f(y3)} Z', GLASS[(i * (3 if n == 16 else 2)) % 5], f' fill-opacity="{rng.uniform(0.7, 1) * dim:.2f}"')
    for i in range(16):
        a = math.tau * (i + 0.5) / 16
        body += f'<circle cx="{f(cx + math.sin(a) * r * 0.585)}" cy="{f(cy - math.cos(a) * r * 0.585)}" r="{f(r * 0.04)}" fill="#ffdf9a"/>'
    return body + f'<circle cx="{f(cx)}" cy="{f(cy)}" r="{f(r * 0.17)}" fill="#ffe2a0"/><circle cx="{f(cx)}" cy="{f(cy)}" r="{f(r)}" fill="none" stroke="#5a2f2c" stroke-width="{f(r * 0.09)}"/>'


def crown_mark(cx, y, s):
    return f'M{f(cx - 11 * s)},{f(y)} L{f(cx - 14 * s)},{f(y - 15 * s)} L{f(cx - 6 * s)},{f(y - 8 * s)} L{f(cx)},{f(y - 19 * s)} L{f(cx + 6 * s)},{f(y - 8 * s)} L{f(cx + 14 * s)},{f(y - 15 * s)} L{f(cx + 11 * s)},{f(y)} Z M{f(cx - 11 * s)},{f(y + 2.5 * s)} h{f(22 * s)} v{f(4 * s)} h{f(-22 * s)} Z '


def lily(cx, y, s):
    """A heraldic lily."""
    side = lambda k: f'M{f(cx + k * 1.5 * s)},{f(y - 3 * s)} C{f(cx + k * 3 * s)},{f(y - 15 * s)} {f(cx + k * 14 * s)},{f(y - 17 * s)} {f(cx + k * 13 * s)},{f(y - 7 * s)} C{f(cx + k * 12 * s)},{f(y - 2 * s)} {f(cx + k * 7 * s)},{f(y - 5 * s)} {f(cx + k * 8 * s)},{f(y - 9 * s)} C{f(cx + k * 5 * s)},{f(y - 8 * s)} {f(cx + k * 4 * s)},{f(y - 4 * s)} {f(cx + k * 4 * s)},{f(y - 2 * s)} Z '  # noqa: E731
    return (
        f'M{f(cx)},{f(y - 24 * s)} C{f(cx + 6 * s)},{f(y - 15 * s)} {f(cx + 4 * s)},{f(y - 8 * s)} {f(cx + 1.6 * s)},{f(y - 2 * s)} h{f(-3.2 * s)} C{f(cx - 4 * s)},{f(y - 8 * s)} {f(cx - 6 * s)},{f(y - 15 * s)} {f(cx)},{f(y - 24 * s)} Z '
        + side(1) + side(-1) + f'M{f(cx - 7 * s)},{f(y - 1.6 * s)} h{f(14 * s)} v{f(3 * s)} h{f(-14 * s)} Z M{f(cx - 2 * s)},{f(y + 2 * s)} h{f(4 * s)} l{f(2 * s)},{f(8 * s)} l{f(-4 * s)},{f(-2 * s)} l{f(-4 * s)},{f(2 * s)} Z '
    )


def hanging(cx, y, w, h, color, dark, mark):
    """A swallow-tailed banner on a gilded rod, its half in the shade."""
    d = f'M{f(cx - w / 2)},{f(y)} h{f(w)} v{f(h)} L{f(cx)},{f(y + h - w * 0.42)} L{f(cx - w / 2)},{f(y + h)} Z'
    half = f'M{f(cx)},{f(y)} h{f(w / 2)} v{f(h)} L{f(cx)},{f(y + h - w * 0.42)} Z'
    trim = f'M{f(cx - w * 0.41)},{f(y)} V{f(y + h * 0.95 - w * 0.09)} L{f(cx)},{f(y + h - w * 0.56)} L{f(cx + w * 0.41)},{f(y + h * 0.95 - w * 0.09)} V{f(y)}'
    return (
        path(d, color) + path(half, dark, ' fill-opacity="0.55"') + line(trim, GOLD, 0.8, f(max(1, w * 0.03)))
        + path(mark(cx, y + h * 0.42, w / 42), GOLD) + path(rect(cx - w * 0.6, y - w * 0.06, w * 1.2, w * 0.08), GOLD)
    )


def candle(x, y, s, gid='fl'):
    return (
        f'<rect x="{f(x - 2.4 * s)}" y="{f(y - 15 * s)}" width="{f(4.8 * s)}" height="{f(15 * s)}" fill="#e9d9b8"/>'
        f'<circle cx="{f(x)}" cy="{f(y - 21 * s)}" r="{f(24 * s)}" fill="url(#{gid})"/>'
        + path(f'M{f(x)},{f(y - 30 * s)} C{f(x + 5 * s)},{f(y - 22 * s)} {f(x + 3 * s)},{f(y - 15 * s)} {f(x)},{f(y - 15 * s)} C{f(x - 3 * s)},{f(y - 15 * s)} {f(x - 5 * s)},{f(y - 22 * s)} {f(x)},{f(y - 30 * s)} Z', '#fff0bf')
    )


def chandelier(cx, y, s, top):
    """An iron ring of candles on chains from the vault."""
    iron = '#1d0c10'
    body = line(f'M{f(cx)},{f(top)} V{f(y - 92 * s)} M{f(cx)},{f(y - 92 * s)} L{f(cx - 70 * s)},{f(y)} M{f(cx)},{f(y - 92 * s)} L{f(cx + 70 * s)},{f(y)} M{f(cx)},{f(y - 92 * s)} L{f(cx - 24 * s)},{f(y + 12 * s)} M{f(cx)},{f(y - 92 * s)} L{f(cx + 24 * s)},{f(y + 12 * s)}', iron, 1, f(2.4 * s))
    back = ''.join(candle(cx + dx * s, y - 13 * s, 0.75 * s) for dx in (-44, 0, 44))
    ring = f'<ellipse cx="{f(cx)}" cy="{f(y)}" rx="{f(72 * s)}" ry="{f(14 * s)}" fill="none" stroke="{iron}" stroke-width="{f(8 * s)}"/><ellipse cx="{f(cx)}" cy="{f(y - 2 * s)}" rx="{f(72 * s)}" ry="{f(14 * s)}" fill="none" stroke="{GOLD}" stroke-opacity="0.55" stroke-width="{f(1.6 * s)}"/>'
    front = ''.join(candle(cx + dx * s, y + (13 if abs(dx) < 40 else 3 if abs(dx) > 60 else 9) * s, s) for dx in (-71, -42, 0, 42, 71))
    return back + body + ring + front


def throne_vault(rng):
    """The hall itself: walls, vault, ribs."""
    defs = vgrad('s', 0, 1100, [(0, '#0d0508'), (0.5, '#2a0f17'), (1, '#4c1e22')]) + rgrad('g', CX, 760, 760, [(0, '#ffc98a', 0.4), (0.4, '#d8683c', 0.16), (1, '#d8683c', 0)])
    body = f'<rect width="{W}" height="{H}" fill="#0b0407"/>'
    for i, z in enumerate(BAYS):
        t = i / (len(BAYS) - 1)
        body += path(nave_arch(z), mix('#1a0a10', '#5a2628', t ** 1.15))
    # diagonal and cross ribs, the ridge of the vault
    for i, z in enumerate(BAYS):
        t = i / (len(BAYS) - 1)
        color, width = mix('#4a2426', '#c47f56', t), 15 * 6.2 / z
        if i + 1 < len(BAYS):
            z2 = BAYS[i + 1]
            zm = 2 * z * z2 / (z + z2)
            (mx, my) = at(0, CROWN - 0.15, zm)
            for a, b in ((z, z2), (z2, z)):
                (x0, y0), (x1, y1) = at(-NAVE, SPRING, a), at(NAVE, SPRING, b)
                body += line(f'M{f(x0)},{f(y0)} Q{f(x0 + (mx - x0) * 0.3)},{f(my + (y0 - my) * 0.16)} {f(mx)},{f(my)} Q{f(x1 + (mx - x1) * 0.3)},{f(my + (y1 - my) * 0.16)} {f(x1)},{f(y1)}', color, 0.6, f(width * 0.5))
            body += f'<circle cx="{f(mx)}" cy="{f(my)}" r="{f(150 / z)}" fill="{GOLD}" fill-opacity="{0.25 + 0.5 * t:.2f}"/>'
        body += line(nave_arch(z, False), color, 0.95, f(width)) + line(nave_arch(z, False), mix('#7a4438', '#ffcf96', t), 0.5, f(max(1.2, width * 0.18)))
    body += line(f'M{CX},{f(at(0, CROWN, BAYS[0])[1])} V{f(at(0, CROWN, BAYS[-1])[1])}', '#8a5040', 0.5, 3)
    return svg(body + f'<rect width="{W}" height="{H}" fill="url(#g)"/>', defs)


def throne_dust(rng):
    """Dust in the candlelight under the vault – it drifts with the clouds layer of the hero."""
    return svg(''.join(
        f'<circle cx="{f(rng.gauss(CX, 420))}" cy="{f(rng.uniform(150, 620))}" r="{rng.choice([1.1, 1.5, 2, 2.6])}" fill="#ffe0b0" fill-opacity="{rng.uniform(0.15, 0.6):.2f}"/>' for _ in range(110)
    ))


def shafts(rng):
    """(defs, body) of the light falling from the windows on the left."""
    defs, body = '', ''
    for i, (x, y, w, lean, alpha) in enumerate(((330, 560, 150, 700, 0.2), (560, 610, 110, 560, 0.22), (742, 650, 80, 430, 0.24), (872, 690, 56, 330, 0.24))):
        defs += f'<linearGradient id="r{i}" gradientUnits="userSpaceOnUse" x1="{x}" y1="{y}" x2="{x + lean}" y2="{y + lean * 0.86:.0f}"><stop offset="0" stop-color="#ffd9a0" stop-opacity="{alpha}"/><stop offset="1" stop-color="#ffb98a" stop-opacity="0"/></linearGradient>'
        for k, part in ((0, 0.42), (0.55, 0.36)):
            body += path(pts((x + w * k, y + 26 * k), (x + w * (k + part), y + 26 * k), (x + w * (k + part) * 1.5 + lean, y + lean * 0.86), (x + w * k * 1.5 + lean, y + lean * 0.86)), f'url(#r{i})')
    for _ in range(70):
        t = rng.random()
        body += f'<circle cx="{f(420 + 560 * rng.random() + 420 * t)}" cy="{f(620 + 500 * t)}" r="{rng.choice([1.1, 1.5, 2, 2.6])}" fill="#ffe6bd" fill-opacity="{rng.uniform(0.2, 0.7):.2f}"/>'
    return defs, body


def throne_apse(rng):
    """The end wall: a rose window over five lancets."""
    x0, y0 = at(-NAVE, 0, 22)
    defs = vgrad('w', 380, 1010, [(0, '#43191f'), (1, '#7a3a30')]) + rgrad('g', CX, 700, 420, [(0, '#ffe0a8', 0.75), (0.5, '#ff9a5a', 0.26), (1, '#ff9a5a', 0)])
    body = path(nave_arch(22), 'url(#w)') + f'<circle cx="{CX}" cy="700" r="420" fill="url(#g)"/>'
    for i, (dx, w, h) in enumerate(((-196, 58, 214), (-103, 64, 246), (0, 74, 274), (103, 64, 246), (196, 58, 214))):
        body += path(gothic(CX + dx - w / 2 - 9, 894, w + 18, h + 20, 0.66), '#2c1015') + line(gothic(CX + dx - w / 2 - 9, 894, w + 18, h + 20, 0.66), '#d8955f', 0.7, 2.4)
        clip, panes = glass(rng, CX + dx - w / 2, 888, w, h, f'l{i}')
        defs += clip
        body += panes
    body += f'<circle cx="{CX}" cy="506" r="92" fill="#2c1015"/>' + rose(rng, CX, 506, 82)
    # the altar rail and a gallery under the windows
    rail = ''.join(gothic(x0 + 10 + i * 27.2, y0 - 26, 20, 52, 0.5) for i in range(20))
    body += path(rect(x0, 908, 2 * (CX - x0), 100), '#54241f') + path(rail, '#24090f') + path(rect(x0, 902, 2 * (CX - x0), 9), '#c98a5a')
    return svg(body, defs)


def throne_nave(rng):
    """Arcades with the windows of the aisles behind them, columns, banners, the floor and the carpet."""
    defs = vgrad('fl', 1000, H, [(0, '#7a3d30'), (0.14, '#4c2222'), (0.5, '#260f14'), (1, '#150a0e')]) + vgrad('ca', 1040, H, [(0, '#c23a42'), (0.35, '#8f1f2f'), (1, '#4a0f1a')])
    defs += spot('gl', '#ffd9a0', 0.6) + spot('f', '#ffb45c', 0.55)
    x0, yf = at(-NAVE, 0, 22)
    floor = path(pts((x0, yf), (2 * CX - x0, yf), at(NAVE + 6, 0, 2), at(-NAVE - 6, 0, 2)), 'url(#fl)')
    floor += f'<rect x="-60" y="1200" width="{W + 120}" height="{H - 1200}" fill="url(#fl)"/>'
    # chequered marble
    zs = [22, 19, 16.4, 14.2, 12.3, 10.6, 9.2, 8, 6.9, 6, 5.2, 4.5, 3.9, 3.4, 3]
    dark = ''
    for r, (a, b) in enumerate(zip(zs, zs[1:])):
        for c in range(-5, 5):
            if (r + c) % 2:
                dark += pts(at(c * 1.24, 0, a), at((c + 1) * 1.24, 0, a), at((c + 1) * 1.24, 0, b), at(c * 1.24, 0, b))
    floor += path(dark, '#170a0e', ' fill-opacity="0.42"')
    # coloured light of the glass on the marble
    for k, (x, z, color) in enumerate(((-4.6, 13, '#e8a53a'), (-3.6, 10, '#c8323c'), (-4.9, 8, '#3f6fd0'), (3.6, 12, '#d8622e'), (4.7, 9, '#7a4fc0'), (4.9, 6.6, '#2f8f6a'))):
        for j in range(3):
            for m in range(4):  # small panes, the outer ones paler
                a, b = z - m * 0.34, z - m * 0.34 - 0.28
                tint = (color, GLASS[(k + j + m) % 5])[(j + m) % 2]
                floor += path(pts(at(x + j * 0.36 + m * 0.1, 0, a), at(x + 0.3 + j * 0.36 + m * 0.1, 0, a), at(x + 0.38 + j * 0.36 + m * 0.1, 0, b), at(x + 0.08 + j * 0.36 + m * 0.1, 0, b)), tint, f' fill-opacity="{0.3 if j == 1 else 0.2}"')
    carpet = path(pts(at(-1.35, 0, 18), at(1.35, 0, 18), at(1.35, 0, 1.9), at(-1.35, 0, 1.9)), 'url(#ca)')
    for s in (-1, 1):
        carpet += path(pts(at(s * 1.24, 0, 18), at(s * 1.16, 0, 18), at(s * 1.16, 0, 1.9), at(s * 1.24, 0, 1.9)), GOLD, ' fill-opacity="0.75"')
    body = floor + carpet

    marks = (crown_mark, lily)
    for i in range(len(BAYS) - 1, 0, -1):
        z1, z0 = BAYS[i], BAYS[i - 1]  # far and near column of the bay
        t = (i - 1) / (len(BAYS) - 2)
        wall, stone = mix('#1d0b11', '#6b3230', t), mix('#2c1318', '#93513f', t)
        for s in (-1, 1):
            # the aisle behind: a lancet on its outer wall
            body += path(pts(at(s * NAVE, 0, z1), at(s * NAVE, SPRING, z1), at(s * NAVE, SPRING, z0), at(s * NAVE, 0, z0)), mix('#16080d', '#3a171c', t))
            zm = 2 * z0 * z1 / (z0 + z1)
            (wx, wy), (_, wt) = at(s * NAVE, 1.5, zm), at(s * NAVE, 5.7, zm)
            ww = abs(at(NAVE, 0, z1)[0] - at(NAVE, 0, z0)[0]) * 0.34
            clip, panes = glass(rng, wx - ww / 2, wy, ww, wy - wt, f'a{i}{"lr"[s > 0]}', cell=max(12, 190 / zm), dim=0.82)
            defs += clip
            body += f'<circle cx="{f(wx)}" cy="{f((wy + wt) / 2)}" r="{f((wy - wt) * 0.8)}" fill="url(#gl)" fill-opacity="0.5"/>' + panes
            # the wall of the nave with its pointed opening
            zi, zo = z0 + (z1 - z0) * 0.1, z1 - (z1 - z0) * 0.1
            (ax, ay), (bx, by) = at(s * NAVE, 0, zi), at(s * NAVE, 0, zo)
            sa, sb = at(s * NAVE, 4.6, zi)[1], at(s * NAVE, 4.6, zo)[1]
            mx, my = at(s * NAVE, 7.1, zm)
            hole = (
                f'M{f(ax)},{f(ay)} V{f(sa)} C{f(ax)},{f(sa - (sa - my) * 0.6)} {f(mx + (ax - mx) * 0.4)},{f(my + (sa - my) * 0.05)} {f(mx)},{f(my)} '
                f'C{f(mx + (bx - mx) * 0.4)},{f(my + (sb - my) * 0.05)} {f(bx)},{f(sb - (sb - my) * 0.6)} {f(bx)},{f(sb)} V{f(by)} Z'
            )
            quad = pts(at(s * NAVE, 0, z1), at(s * NAVE, SPRING, z1), at(s * NAVE, SPRING, z0), at(s * NAVE, 0, z0))
            body += path(quad + hole, wall, ' fill-rule="evenodd"') + line(hole, stone, 0.95, f(46 / zm)) + line(hole, '#ffcb94', round(0.1 + 0.3 * t, 2), f(14 / zm))
            (cx0, cy0), (cx1, cy1) = at(s * NAVE, 7.7, z0), at(s * NAVE, 7.7, z1)
            body += line(f'M{f(cx0)},{f(cy0)} L{f(cx1)},{f(cy1)}', stone, 1, f(34 / zm))
        for s in (-1, 1):
            # the far column of the bay: a bundle of shafts
            (px, base), (_, cap) = at(s * NAVE, 0, z1), at(s * NAVE, SPRING, z1)
            u = F / z1
            for k, (dx, w, shade) in enumerate(((-0.42, 0.3, 0.35), (-0.18, 0.4, 0.8), (0.16, 0.28, 0.45))):
                x = px + (dx if s < 0 else -dx - w) * u
                body += path(rect(x, cap, w * u, base - cap), mix('#2a1116', mix('#7a3f36', '#c98a62', t), shade))
            body += path(rect(px - 0.56 * u, base - 0.5 * u, 1.12 * u, 0.5 * u) + rect(px - 0.62 * u, cap - 0.16 * u, 1.24 * u, 0.24 * u), mix('#3a1a1c', '#a86a4c', t))
            body += path(f'M{f(px - 0.44 * u)},{f(cap + 0.7 * u)} L{f(px - 0.6 * u)},{f(cap + 0.08 * u)} H{f(px + 0.6 * u)} L{f(px + 0.44 * u)},{f(cap + 0.7 * u)} Z', mix('#5a3426', GOLD, 0.25 + 0.5 * t))
            # a banner on every column
            color, shadow = (('#a3263a', '#5a0f1f'), ('#26468f', '#142654'))[i % 2]
            bx, byy = at(s * (NAVE - 0.95), 7.2, z1)
            body += hanging(bx, byy, 1.0 * u, 3.3 * u, mix('#2a0d14', color, 0.55 + 0.45 * t), shadow, marks[i % 2])
    return svg(body, defs)


def armour(x, y, s, flip=1):
    """A suit of armour leaning on its sword."""
    def p(dx, dy):
        return f'{f(x + dx * s * flip)},{f(y + dy * s)}'

    steel, dark, lit = '#5d4a50', '#2b1a20', '#e0b38a'
    legs = f'M{p(-15, 0)} L{p(-13, -52)} L{p(-2, -52)} L{p(-3, 0)} Z M{p(3, 0)} L{p(2, -52)} L{p(13, -52)} L{p(15, 0)} Z M{p(-20, 0)} h{f(17 * s * flip)} v{f(5 * s)} h{f(-17 * s * flip)} Z M{p(3, 0)} h{f(17 * s * flip)} v{f(5 * s)} h{f(-17 * s * flip)} Z '
    torso = f'M{p(-16, -50)} L{p(-20, -88)} Q{p(0, -102)} {p(20, -88)} L{p(16, -50)} Q{p(0, -42)} {p(-16, -50)} Z '
    arms = f'M{p(-19, -92)} Q{p(-34, -88)} {p(-30, -66)} L{p(-10, -46)} L{p(-4, -52)} L{p(-19, -70)} Z M{p(19, -92)} Q{p(34, -88)} {p(30, -66)} L{p(10, -46)} L{p(4, -52)} L{p(19, -70)} Z '
    helm = f'M{p(-10, -98)} L{p(-11, -114)} Q{p(0, -130)} {p(11, -114)} L{p(10, -98)} Q{p(0, -92)} {p(-10, -98)} Z '
    plume = f'M{p(0, -124)} Q{p(-6, -146)} {p(-24, -140)} Q{p(-12, -134)} {p(-4, -119)} Z '
    blade = f'M{p(-2.4, 4)} L{p(-2.4, -46)} L{p(2.4, -46)} L{p(2.4, 4)} L{p(0, 10)} Z M{p(-12, -46)} h{f(24 * s * flip)} v{f(-4 * s)} h{f(-24 * s * flip)} Z M{p(-1.8, -50)} L{p(1.8, -50)} L{p(1.8, -64)} L{p(-1.8, -64)} Z '
    return (
        path(plume, '#a3263a') + path(legs + torso, steel) + path(helm, steel) + path(f'M{p(-9, -111)} h{f(18 * s * flip)} v{f(3.4 * s)} h{f(-18 * s * flip)} Z', dark)
        + path(f'M{p(0, -50)} L{p(0, -96)} Q{p(12, -95)} {p(20, -88)} L{p(16, -50)} Z', dark, ' fill-opacity="0.45"') + path(blade, '#cbb9ae') + path(arms, '#6f585c')
        + line(f'M{p(-20, -88)} Q{p(0, -102)} {p(20, -88)} M{p(-11, -114)} Q{p(0, -130)} {p(11, -114)}', lit, 0.8, f(1.8 * s))
    )


def candelabrum(x, y, s):
    iron = '#1f0d11'
    arms = f'M{f(x)},{f(y)} V{f(y - 150 * s)} M{f(x - 34 * s)},{f(y - 142 * s)} Q{f(x - 32 * s)},{f(y - 112 * s)} {f(x)},{f(y - 112 * s)} Q{f(x + 32 * s)},{f(y - 112 * s)} {f(x + 34 * s)},{f(y - 142 * s)} M{f(x)},{f(y - 16 * s)} L{f(x - 22 * s)},{f(y)} M{f(x)},{f(y - 16 * s)} L{f(x + 22 * s)},{f(y)}'
    return line(arms, iron, 1, f(5 * s)) + line(arms, GOLD, 0.35, f(1.2 * s)) + ''.join(candle(x + dx * s, y - dy * s, 1.2 * s, 'fl') for dx, dy in ((-34, 142), (0, 152), (34, 142)))


def throne_seat(rng):
    """The dais with the throne, armour on both sides, candles along the carpet, chandeliers."""
    defs = spot('fl', '#ffb45c', 0.62) + rgrad('aura', CX, 880, 320, [(0, '#ffe0a4', 0.62), (0.45, '#ff9f55', 0.24), (1, '#ff9f55', 0)])
    defs += vgrad('st', 1000, 1076, [(0, '#8a4a3c'), (1, '#3a191c')]) + vgrad('bk', 700, 990, [(0, '#f6d48e'), (0.5, '#b87a34'), (1, '#6e3d1f')])
    body = f'<circle cx="{CX}" cy="880" r="320" fill="url(#aura)"/>'
    for i, (w, y) in enumerate(((470, 1052), (400, 1030), (330, 1008))):
        body += path(rect(CX - w / 2, y, w, 24), 'url(#st)') + path(rect(CX - w / 2, y, w, 4), '#d79a68') + path(rect(CX - 78 + i * 6, y, 156 - i * 12, 24), '#a3263a') + path(rect(CX - 78 + i * 6, y, 156 - i * 12, 4), '#e0606a')
    g = 1008
    # the drapery behind the throne, held by a gilded crown
    drape = ''
    for s in (-1, 1):
        drape += path(f'M{CX},726 C{f(CX + s * 34)},744 {f(CX + s * 96)},770 {f(CX + s * 118)},{g} H{f(CX + s * 74)} C{f(CX + s * 76)},860 {f(CX + s * 40)},790 {CX},752 Z', '#8f1f2f')
        for k in (0.35, 0.7):
            drape += line(f'M{f(CX + s * 8)},736 C{f(CX + s * (34 + 26 * k))},{f(748 + 20 * k)} {f(CX + s * (76 + 38 * k))},{f(800 - 24 * k)} {f(CX + s * (74 + 42 * k))},{g}', '#5a0f1f', 0.8, 3)
        drape += line(f'M{CX},726 C{f(CX + s * 34)},744 {f(CX + s * 96)},770 {f(CX + s * 118)},{g}', GOLD, 0.9, 2.6)
    body += drape + path(crown_mark(CX, 738, 2.0), GOLD)
    back = f'M{CX - 46},{g - 30} V{g - 158} L{CX - 38},{g - 172} L{CX - 30},{g - 158} V{g - 166} Q{CX - 26},{g - 196} {CX},{g - 214} Q{CX + 26},{g - 196} {CX + 30},{g - 166} V{g - 158} L{CX + 38},{g - 172} L{CX + 46},{g - 158} V{g - 30} Z'
    body += path(back, 'url(#bk)') + line(back, '#fff0c4', 0.65, 2) + path(f'M{CX - 28},{g - 40} V{g - 146} Q{CX - 22},{g - 176} {CX},{g - 188} Q{CX + 22},{g - 176} {CX + 28},{g - 146} V{g - 40} Z', '#8f1f2f') + path(lily(CX, g - 104, 1.5), GOLD)
    body += path(rect(CX - 60, g - 62, 120, 20), 'url(#bk)') + path(rect(CX - 48, g - 52, 96, 16), '#b22f40') + path(rect(CX - 60, g - 62, 18, 62) + rect(CX + 42, g - 62, 18, 62) + rect(CX - 60, g - 22, 120, 9), 'url(#bk)')
    body += ''.join(f'<circle cx="{CX + s * 51}" cy="{g - 68}" r="10" fill="#f6d48e"/><circle cx="{CX + s * 38}" cy="{g - 176}" r="5" fill="#fff0c4"/>' for s in (-1, 1)) + f'<circle cx="{CX}" cy="{g - 218}" r="7" fill="#fff0c4"/>'
    for s in (-1, 1):
        body += armour(CX + s * 172, 1042, 1.15, -s)
    for z in (13.4, 9.6, 7.1):
        for s in (-1, 1):
            x, y = at(s * 3.05, 0, z)
            body += candelabrum(x, y, 15.4 / z)
    for x, y, s in ((3.4, 8.1, 13.4), (3.5, 7.7, 8.6)):
        for side in (-1, 1):
            cx, cy = at(side * x, y, s)
            body += chandelier(cx, cy, 12 / s, at(0, CROWN - 2, s)[1])
    more, light = shafts(rng)
    return svg(light + body, defs + more)


def halberdier(x, y, s, flip=1):
    """A guard from behind: a kettle hat, a cape over the mail, a halberd."""
    def p(dx, dy):
        return f'{f(x + dx * s * flip)},{f(y + dy * s)}'

    cape = f'M{p(-46, 60)} C{p(-56, -60)} {p(-52, -132)} {p(-27, -156)} Q{p(0, -170)} {p(27, -156)} C{p(52, -132)} {p(56, -60)} {p(48, 60)} Z '
    neck = f'M{p(-13, -154)} L{p(-14, -186)} H{f(x + 14 * s * flip)} L{p(13, -154)} Z '
    hat = f'M{p(-34, -180)} Q{p(-18, -188)} {p(-16, -196)} Q{p(-14, -218)} {p(0, -221)} Q{p(14, -218)} {p(16, -196)} Q{p(18, -188)} {p(34, -180)} Q{p(0, -170)} {p(-34, -180)} Z '
    pole = f'M{p(66, 60)} L{p(66, -300)} L{p(71, -300)} L{p(72, 60)} Z '
    head = f'M{p(65, -292)} L{p(68.5, -398)} L{p(72, -292)} Z M{p(71, -318)} L{p(96, -334)} C{p(116, -312)} {p(116, -276)} {p(96, -254)} L{p(71, -270)} Z M{p(66, -304)} L{p(38, -292)} L{p(66, -282)} Z '
    folds = ''.join(f'M{p(k * 15, -140 + abs(k) * 8)} Q{p(k * 19, -40)} {p(k * 20, 60)} ' for k in (-2, -1, 0, 1, 2))
    return (
        path(pole, '#0c0507') + path(head, '#1a0c10') + line(f'M{p(96, -334)} C{p(116, -312)} {p(116, -276)} {p(96, -254)} M{p(68.5, -398)} L{p(72, -292)}', '#f0b27c', 0.75, 2.4)
        + path(cape, '#1c090f') + path(neck, '#0c0507') + path(hat, '#160a0e') + line(folds, '#070304', 0.9, 4)
        + line(f'M{p(-34, -180)} Q{p(-18, -188)} {p(-16, -196)} Q{p(-14, -218)} {p(0, -221)} Q{p(14, -218)} {p(16, -196)} Q{p(18, -188)} {p(34, -180)} M{p(-46, 60)} C{p(-56, -60)} {p(-52, -132)} {p(-27, -156)} M{p(27, -156)} C{p(52, -132)} {p(56, -60)} {p(48, 60)}', '#e08d5e', 0.6, 2.4)
    )


def throne_near(rng):
    """Two great columns with curtains at the edges, guards, the last steps."""
    defs = vgrad('n', 1180, H, [(0, '#241016'), (0.5, '#1a0b10'), (1, '#150a0e')]) + vgrad('cu', 0, 1300, [(0, '#3a0d18'), (0.6, '#6a1626'), (1, '#24090f')])
    defs += '<linearGradient id="co" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#0c0407"/><stop offset=".62" stop-color="#1f0c11"/><stop offset=".86" stop-color="#5a2a28"/><stop offset="1" stop-color="#2a1115"/></linearGradient>'
    body = ''
    for s in (-1, 1):
        edge_x = -60 if s < 0 else W + 60
        out = lambda dx: edge_x - s * dx  # noqa: E731
        shaft = rect(min(out(0), out(250)), -20, 250, 1290)
        body += f'<g{"" if s < 0 else f""" transform="translate({W} 0) scale(-1 1)" """}>' + path(rect(-60, -20, 250, 1290), 'url(#co)') + ''.join(line(f'M{x},-20 V1270', c, 0.5, 3) for x, c in ((60, '#050203'), (118, '#8a4a3c'), (158, '#0a0305'))) + path(rect(-60, 1160, 286, 60) + rect(-60, 1210, 320, 70), '#1a0a0e') + '</g>'
        # a curtain gathered on the column
        c = lambda dx, y: f'{f(out(dx))},{y}'  # noqa: E731
        folds = ''.join(line(f'M{c(200 + k * 46, -20)} C{c(230 + k * 40, 260)} {c(230 + k * 26, 470)} {c(186 + k * 8, 640)}', '#24060d', 0.85, 6) for k in range(1, 5))
        body += path(f'M{c(150, -20)} H{f(out(470))} C{c(440, 260)} {c(330, 480)} {c(236, 640)} C{c(300, 820)} {c(286, 1010)} {c(296, 1240)} H{f(out(150))} Z', 'url(#cu)') + folds
        body += ''.join(line(f'M{c(200 + k * 12, 650)} C{c(210 + k * 24, 830)} {c(204 + k * 24, 1040)} {c(206 + k * 24, 1236)}', '#24060d', 0.8, 5) for k in range(4))
        body += line(f'M{c(470, -20)} C{c(440, 260)} {c(330, 480)} {c(236, 640)} C{c(300, 820)} {c(286, 1010)} {c(296, 1240)}', GOLD, 0.7, 5)
        body += path(f'M{c(150, 628)} Q{c(200, 668)} {c(250, 628)} L{c(250, 652)} Q{c(200, 692)} {c(150, 652)} Z', GOLD) + path(f'M{c(236, 650)} L{c(254, 740)} L{c(226, 740)} Z', GOLD)
        assert shaft
    floor = poly([(-60, 1262), (420, 1256), (1280, 1300), (2140, 1256), (W + 60, 1262)])
    body += path(close_down(floor), 'url(#n)') + line(floor, '#d8835a', 0.3, 3)
    body += halberdier(560, 1296, 1.15, -1) + halberdier(W - 560, 1296, 1.15, 1)
    return svg(body, defs)


def throne_night_far(rng):
    """Behind the pages: a dark arcade, one window with light at the landmark."""
    defs = vgrad('f', 250, NH, [(0, '#1c0d13'), (1, '#241117')]) + rgrad('g', TOWER_X, 420, 230, [(0, '#ff9a5a', 0.2), (1, '#ff9a5a', 0)])
    body = ''
    step = 256
    for i in range(-1, 11):
        x = TOWER_X - 128 + (i - 8) * step
        body += path(gothic(x + 34, NH, step - 68, 500, 0.62), '#1f0f15') + line(gothic(x + 34, NH, step - 68, 500, 0.62), '#c98a6a', 0.1, 3)
        body += line(gothic(x + 62, NH, step - 124, 440, 0.62), '#c98a6a', 0.06, 2)
        body += path(rect(x - 13, 300, 26, NH - 300), '#1a0c12') + path(rect(x - 21, 392, 42, 12), '#2a151b') + line(f'M{x - 13},404 V{NH} M{x + 13},404 V{NH}', '#c98a6a', 0.08, 2)
    clip, panes = glass(rng, TOWER_X - 42, 590, 84, 300, 'w', cell=17, dim=0.4)
    body += f'<circle cx="{TOWER_X}" cy="420" r="230" fill="url(#g)"/>' + f'<g opacity="0.34">{panes}</g>'
    return nsvg(body, defs + clip)


def throne_night_near(rng):
    """A balustrade of small arches with a few candles; ends in the footer's colour."""
    defs = vgrad('n', 600, NH, [(0, '#1b0d12'), (1, '#221218')]) + spot('fl', '#ffb45c', 0.3)
    top, rail = 612, ''
    for x in range(-20, NW + 40, 46):
        rail += gothic(x, top + 62, 32, 58, 0.5)
    body = path(rect(-60, top, NW + 120, 70), '#1c0e13') + path(rail, '#0f080b') + path(rect(-60, top - 12, NW + 120, 14), '#1d0e13') + line(f'M-60,{top - 12} H{NW + 60}', '#c98a6a', 0.14, 2) + path(rect(-60, top + 60, NW + 120, NH), 'url(#n)')
    for x in (70, 112, 480, 1890, 2480, 2516):
        body += f'<g opacity="0.5">{candle(x, top - 11, 1.2)}</g>'
    return nsvg(body, defs)


# =============================================================== moonlit – a castle of many towers before a huge moon

MOON_C, MOON_R = (CX, 838), 322
NIGHT, WARM = '#141128', '#ffcf8a'


def moonlit_sky(rng):
    mx, my = MOON_C
    defs = vgrad('s', 0, H, [(0, '#06061a'), (0.24, '#131235'), (0.44, '#2d2861'), (0.6, '#5b4d92'), (0.72, '#9484bb'), (1, '#b9a9cf')])
    defs += rgrad('g', mx, my, 1150, [(0, '#e8ddff', 0.85), (0.3, '#b9a4ea', 0.42), (0.6, '#7c68c4', 0.14), (1, '#7c68c4', 0)])
    defs += rgrad('m', mx - 90, my - 120, 520, [(0, '#fffdf6', 1), (0.55, '#efe6fb', 1), (1, '#c4b2e6', 1)]) + f'<clipPath id="mc"><circle cx="{mx}" cy="{my}" r="{MOON_R}"/></clipPath>'
    seas = ''
    for x, y, rx, ry, a in ((-150, -130, 96, 70, 12), (-40, -190, 70, 44, -8), (120, -120, 110, 78, 20), (190, 30, 70, 96, -14), (-190, 60, 74, 110, 8), (-60, 150, 130, 70, -6), (60, 20, 60, 40, 0)):
        k, ring = 14, []
        for i in range(k):
            t = math.tau * i / k
            w = rng.uniform(0.78, 1.12)
            ring.append((mx + x + math.cos(t + math.radians(a)) * rx * w, my + y + math.sin(t + math.radians(a)) * ry * w))
        seas += path(smooth(ring + ring[:1]) + ' Z', '#a996d6', f' fill-opacity="{rng.uniform(0.2, 0.36):.2f}"')
    craters = ''.join(
        f'<circle cx="{f(cx)}" cy="{f(cy)}" r="{f(r)}" fill="#b7a4de" fill-opacity="0.35"/><path d="M{f(cx - r)},{f(cy)} A{f(r)},{f(r)} 0 0 1 {f(cx + r * 0.5)},{f(cy - r * 0.86)}" fill="none" stroke="#ffffff" stroke-opacity="0.55" stroke-width="2"/>'
        for cx, cy, r in ((mx + rng.uniform(-280, 280), my + rng.uniform(-290, 160), rng.uniform(6, 26)) for _ in range(20))
    )
    body = f'<rect width="{W}" height="{H}" fill="url(#s)"/>' + stars(rng, 330, 860, '#f2ecff', lambda x, y: math.hypot(x - mx, y - my) < MOON_R + 30)
    for x, y, r in ((410, 210, 13), (2060, 150, 15), (1870, 420, 10), (640, 470, 9), (2330, 380, 11)):  # stars with rays
        body += path(f'M{x},{y - r} Q{x},{y} {x + r},{y} Q{x},{y} {x},{y + r} Q{x},{y} {x - r},{y} Q{x},{y} {x},{y - r} Z', '#fffaf0', ' fill-opacity="0.9"')
    body += f'<rect width="{W}" height="{H}" fill="url(#g)"/><g id="moon"><circle cx="{mx}" cy="{my}" r="{MOON_R}" fill="url(#m)"/><g clip-path="url(#mc)">{seas}{craters}</g><circle cx="{mx}" cy="{my}" r="{MOON_R}" fill="none" stroke="#fffaff" stroke-opacity="0.6" stroke-width="3"/></g>'
    return svg(body, defs)


def bat(x, y, s, lift):
    """Two bent wings with a scalloped edge; `lift` = how high the tips are."""
    def p(dx, dy):
        return f'{f(x + dx * s)},{f(y + dy * s)}'

    d = f'M{p(0, -5)} '
    for k in (1, -1):
        wing = [f'L{p(k * 4, -11)} L{p(k * 6, -4)} ', f'Q{p(k * 18, -14 - lift)} {p(k * 30, -10 - lift)} Q{p(k * 46, -8 - lift * 0.6)} {p(k * 60, 4 - lift * 0.2)} ', f'Q{p(k * 48, 0)} {p(k * 41, 9)} Q{p(k * 32, 1)} {p(k * 23, 10)} Q{p(k * 14, 3)} {p(k * 4, 12)} L{p(0, 16)} ']
        d += ''.join(wing) + (f'Z M{p(0, -5)} ' if k > 0 else 'Z')
    return d


def moonlit_clouds(rng):
    """Torn strips of cloud across the moon, bats."""
    body, defs = '', ''
    for i, (cx, cy, length, thick, a) in enumerate(((1010, 640, 900, 20, 0.62), (1590, 760, 780, 17, 0.55), (420, 520, 760, 20, 0.5), (2160, 560, 820, 22, 0.5), (1260, 900, 940, 16, 0.5), (2300, 800, 560, 14, 0.45), (180, 780, 600, 14, 0.45))):
        n, up, down = 16, [], []
        for k in range(n + 1):
            t = k / n
            env = math.sin(math.pi * t) ** 0.7
            up.append((cx - length / 2 + length * t, cy - thick * env * rng.uniform(0.5, 1.7)))
            down.append((cx + length / 2 - length * t, cy + thick * env * rng.uniform(0.15, 0.6)))
        defs += f'<linearGradient id="k{i}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#6d5aa8" stop-opacity="0"/><stop offset=".3" stop-color="#6d5aa8" stop-opacity="{a}"/><stop offset=".7" stop-color="#7c69b8" stop-opacity="{a}"/><stop offset="1" stop-color="#6d5aa8" stop-opacity="0"/></linearGradient>'
        body += path(smooth(up) + ' L' + smooth(down)[1:] + ' Z', f'url(#k{i})')
        body += line(smooth(up), '#efe4ff', 0.2, 2)
    bats = ''.join(bat(x, y, s, lift) for x, y, s, lift in ((1034, 566, 0.62, 12), (1100, 530, 0.46, -2), (968, 604, 0.4, 8), (1500, 590, 0.5, 4), (1562, 630, 0.36, 14), (1440, 548, 0.32, -4), (820, 480, 0.44, 10), (1770, 500, 0.4, 6)))
    return svg(body + path(bats, '#171233'), defs)


def crag(rng, x, top, base, half, steps=7):
    """A jagged mountain: (silhouette, moonlit facets, shaded facets)."""
    left = [(x - half * (i / steps) ** 0.9 + rng.uniform(-0.07, 0.07) * half, top + (base - top) * (i / steps) + rng.uniform(-16, 16)) for i in range(1, steps + 1)]
    right = [(x + half * (i / steps) ** 0.9 + rng.uniform(-0.07, 0.07) * half, top + (base - top) * (i / steps) + rng.uniform(-16, 16)) for i in range(1, steps + 1)]
    spine = [(x + rng.uniform(-0.16, 0.16) * half, top + (base - top) * (i / steps)) for i in range(1, steps + 1)]
    return poly(list(reversed(left)) + [(x, top)] + right) + 'Z ', left, right, spine


def moonlit_far(rng):
    defs = vgrad('b', 520, 1040, [(0, '#5a4f93'), (1, '#a394c9')]) + vgrad('f', 620, 1060, [(0, '#3d3570'), (1, '#8073b2')]) + vgrad('h', 900, 1060, [(0, '#c9bbe4', 0), (1, '#c9bbe4', 0.7)])
    body = ''
    rows = (('url(#b)', '#d8ccf4', ((60, 600, 280), (420, 660, 260), (760, 800, 200), (1830, 780, 220), (2150, 640, 280), (2510, 590, 280))), ('url(#f)', '#c2b3ea', ((-30, 720, 260), (270, 770, 230), (590, 860, 190), (1990, 850, 210), (2330, 760, 250), (2600, 700, 260))))
    for color, light, spec in rows:
        for x, top, half in spec:
            outline, left, right, spine = crag(rng, x, top, 1060, half)
            toward = right if x < CX else left  # the slope facing the moon
            body += path(outline, color) + path(poly([(x, top)] + toward + list(reversed(spine))) + 'Z', light, ' fill-opacity="0.2"') + line(poly([(x, top)] + toward), light, 0.5, 2)
    return svg(body + f'<rect y="900" width="{W}" height="180" fill="url(#h)"/><rect x="-60" y="1058" width="{W + 120}" height="{H}" fill="#9384bd"/>', defs)


def moonlit_mid(rng):
    """The lake with the path of the moon, wooded shores."""
    defs = vgrad('w', 1040, H, [(0, '#a79ad0'), (0.1, '#6a5da0'), (0.4, '#2a2456'), (1, '#0d0c1a')]) + vgrad('sh', 900, 1140, [(0, '#2b2552'), (1, '#191536')])
    body = f'<rect x="-60" y="1042" width="{W + 120}" height="{H}" fill="url(#w)"/>'
    for _ in range(150):
        t = rng.random() ** 1.6
        y = 1048 + 330 * t
        x = CX + rng.gauss(0, 120 + 200 * t)
        w = rng.uniform(30, 130) * (0.6 + t)
        body += f'<rect x="{f(x - w / 2)}" y="{f(y)}" width="{f(w)}" height="{f(1.6 + 3 * t)}" rx="2" fill="#f6efff" fill-opacity="{0.6 * (1 - t) + 0.08:.2f}"/>'
    trees = ''
    for s in (-1, 1):
        shore = [(CX + s * d, y + rng.uniform(-8, 8)) for d, y in ((1400, 900), (1180, 936), (960, 980), (760, 1020), (600, 1052), (470, 1076))]
        for x0, y0, n in ((1330, 912, 9), (1080, 956, 8), (860, 1000, 7), (690, 1036, 5)):
            for _ in range(n):
                x = CX + s * (x0 + rng.uniform(-110, 110))
                trees += pine(rng, x, y0 + rng.uniform(6, 26), rng.uniform(60, 118) * (0.55 + x0 / 2200))
        body += path(poly(shore) + f' L{f(CX + s * 1400)},1130 Z', 'url(#sh)') + line(poly(shore), '#cdbef0', 0.35, 2)
    return svg(body + path(trees, '#1a163a'), defs)


def spire(x, y, w, h, roof, over=None):
    """(wall, roof) of a round tower with a corbelled head under a tall cone."""
    over = w * 0.16 if over is None else over
    wall = rect(x - w / 2, y - h, w, h) + rect(x - w / 2 - over * 0.7, y - h, w + over * 1.4, min(22, w * 0.5)) + poly([(x + w / 2 + over * 0.7, y - h + min(22, w * 0.5)), (x + w / 2, y - h + min(34, w * 0.8)), (x - w / 2, y - h + min(34, w * 0.8)), (x - w / 2 - over * 0.7, y - h + min(22, w * 0.5))]) + 'Z '
    top = y - h
    e = w / 2 + over * 1.3
    cap = f'M{f(x - e)},{f(top + 2)} Q{f(x - w * 0.2)},{f(top - roof * 0.3)} {f(x)},{f(top - roof)} Q{f(x + w * 0.2)},{f(top - roof * 0.3)} {f(x + e)},{f(top + 2)} Z M{f(x - 1.3)},{f(top - roof + 6)} v{f(-roof * 0.16 - 6)} h2.6 v{f(roof * 0.16 + 6)} Z '
    return wall, cap


def moonlit_castle(rng):
    g = 900
    defs = vgrad('r', g - 20, 1190, [(0, '#3a3268'), (0.4, '#231e47'), (1, '#15122c')]) + spot('w', '#ffb45c', 0.55) + vgrad('b', 420, g, [(0, '#1c1840'), (1, '#2b2553')])
    defs += rgrad('aura', CX, 1150, 520, [(0, '#d9ccff', 0.5), (1, '#d9ccff', 0)], sy=0.22)
    # the crag
    rock = [(CX - 470, 1190), (CX - 400, 1120), (CX - 352, 1096), (CX - 322, 1010), (CX - 286, 984), (CX - 262, g + 24), (CX - 214, g + 4), (CX - 60, g - 6), (CX + 90, g), (CX + 218, g + 6), (CX + 268, g + 30), (CX + 290, 996), (CX + 340, 1030), (CX + 366, 1104), (CX + 430, 1130), (CX + 490, 1190)]
    rock = [(x, y + rng.uniform(-6, 6)) for x, y in rock]
    facets = ''
    for _ in range(26):
        x = CX + rng.uniform(-300, 300)
        y = rng.uniform(g + 30, 1096)
        w = rng.uniform(16, 46)
        facets += f'M{f(x)},{f(y)} l{f(w)},{f(rng.uniform(8, 30))} l{f(-w * 0.3)},{f(min(1176 - y, rng.uniform(40, 90)))} Z '
    walls, roofs, spots = '', '', []

    def tower(dx, y, w, h, roof, slits=()):
        nonlocal walls, roofs
        a, b = spire(CX + dx, y, w, h, roof)
        walls += a
        roofs += b
        spots.extend((CX + dx + k - 3.5, y - v) for k, v in slits)

    # the back row, the keep and its turrets, the palace, the front
    tower(-196, g, 34, 250, 104, ((0, 206), (0, 150)))
    tower(204, g, 36, 218, 110, ((0, 176),))
    tower(-118, g, 40, 330, 132, ((0, 286), (0, 226), (0, 180)))
    tower(124, g, 44, 296, 140, ((0, 250), (0, 190)))
    walls += rect(CX - 74, g - 320, 148, 330) + merlons(CX - 74, g - 320, 148, 14, 10, 15)
    tower(-62, g - 300, 24, 62, 66)
    tower(62, g - 300, 24, 62, 66)
    tower(8, g - 310, 46, 118, 150, ((0, 88), (0, 52)))
    spots += [(CX - 44, g - 280), (CX - 4, g - 280), (CX + 36, g - 280), (CX - 44, g - 232), (CX + 36, g - 232), (CX - 4, g - 184)]
    # the palace with a steep roof and dormers
    walls += rect(CX - 178, g - 132, 150, 140) + rect(CX + 30, g - 116, 164, 124)
    roofs += f'M{CX - 190},{g - 128} L{CX - 160},{g - 206} H{CX - 46} L{CX - 16},{g - 128} Z M{CX + 18},{g - 112} L{CX + 50},{g - 186} H{CX + 172} L{CX + 206},{g - 112} Z '
    for x, y in ((CX - 138, g - 146), (CX - 92, g - 146), (CX + 76, g - 130), (CX + 124, g - 130)):
        walls += rect(x - 9, y - 14, 18, 22)
        roofs += cone(x - 9, y - 13, 18, 22, 4)
        spots.append((x - 3.5, y - 10))
    spots += [(CX - 164 + k * 32, g - 96) for k in range(4)] + [(CX + 46 + k * 34, g - 84) for k in range(4)]
    # the curtain wall with its gate and corner towers
    walls += rect(CX - 246, g - 58, 492, 74) + merlons(CX - 246, g - 58, 492, 13, 9, 13)
    tower(-250, g + 16, 52, 128, 88, ((0, 84),))
    tower(252, g + 20, 54, 144, 92, ((0, 96),))
    walls += rect(CX - 44, g - 104, 88, 120) + merlons(CX - 44, g - 104, 88, 11, 8, 12)
    gate = gothic(CX - 20, g + 10, 40, 74, 0.55)
    # the bridge over the lake to the left shore, a tower in its middle
    deck, bridge, holes = 1002, '', ''
    x0, x1 = CX - 1010, CX - 300
    bridge += path(rect(x0, deck, x1 - x0, 26) + merlons(x0, deck, x1 - x0, 12, 12, 9), '#241f49')
    n, span = 8, (x1 - x0) / 8
    piers = ''
    for k in range(n):
        xa = x0 + k * span
        base = 1092 + 26 * math.sin(math.pi * (k + 0.5) / n)
        piers += f'M{f(xa)},{deck + 20} H{f(xa + span)} V{f(base + 40)} H{f(xa + span - 9)} V{f(deck + 82)} C{f(xa + span - 9)},{f(deck + 52)} {f(xa + span * 0.72)},{f(deck + 36)} {f(xa + span / 2)},{f(deck + 34)} C{f(xa + span * 0.28)},{f(deck + 36)} {f(xa + 9)},{f(deck + 52)} {f(xa + 9)},{f(deck + 82)} V{f(base + 40)} H{f(xa)} Z '
    bridge += path(piers, '#1e1a40') + line(f'M{f(x0)},{deck} H{f(x1)}', '#cdbef0', 0.6, 2.4)
    tx = x0 + span * 4
    a, b = spire(tx, deck + 100, 58, 196, 92)
    bridge += path(a, '#241f49') + path(b, '#15122f') + path(gothic(tx - 14, deck + 2, 28, 50, 0.5), '#0d0b20')
    lamps = [(x0 + span * k, deck - 34) for k in (1, 2, 3, 5, 6, 7)]
    bridge += line(''.join(f'M{f(x)},{deck} V{f(y + 6)} ' for x, y in lamps), '#15122f', 1, 3.4) + ''.join(f'<circle cx="{f(x)}" cy="{f(y)}" r="24" fill="url(#w)"/><circle cx="{f(x)}" cy="{f(y)}" r="4.6" fill="#ffe2a6"/>' for x, y in lamps)
    # reflections of the lamps
    bridge += ''.join(f'<rect x="{f(x - 3 + rng.uniform(-3, 3))}" y="{f(1128 + j * 12)}" width="{f(rng.uniform(8, 22))}" height="2.6" rx="1.3" fill="#ffca7a" fill-opacity="{0.55 - j * 0.09:.2f}"/>' for x, _ in lamps for j in range(5))
    # a lone rider on the bridge
    hx, hy = x0 + span * 5.5, deck - 2
    rider = f'M{f(hx - 17)},{hy} l3,-15 q-8,-9 0,-14 l22,-1 l9,-12 l7,2 l3,6 l-7,1 l-3,10 l-3,9 l2,14 h-3 l-4,-12 l-12,0 l-6,12 h-3 l3,-13 l-3,0 l-2,13 Z M{f(hx - 5)},{hy - 28} l1,-17 q4,-9 9,0 l2,17 Z M{f(hx - 1)},{hy - 47} a4,4 0 1 0 8,0 a4,4 0 1 0 -8,0 Z M{f(hx + 9)},{hy - 26} l1.6,0 l0,-46 l-1.6,0 Z M{f(hx + 10.6)},{hy - 72} l15,5 l-15,5 Z '
    # the light of the moon on the edges of the towers
    rims = ''.join(line(f'M{f(CX + dx + w / 2)},{f(y - h + 40)} V{f(y - 60)}', '#d9ccff', 0.4, 2) for dx, y, w, h in ((-196, g, 34, 250), (-118, g, 40, 330), (124, g, 44, 296), (204, g, 36, 218)))
    trees = ''.join(pine(rng, CX + dx, y, h) for dx, y, h in ((-306, 1004, 74), (-330, 1040, 92), (-280, 960, 58), (300, 1012, 84), (330, 1042, 96), (276, 950, 54), (374, 1112, 90), (-392, 1122, 86)))
    flags = ''.join(f'<path d="M{f(x)},{f(y)} v-20" stroke="#15122f" stroke-width="2.4"/><path d="M{f(x)},{f(y - 20)} q14,3 30,9 q-14,4 -30,7 Z" fill="#b23a63"/>' for x, y in ((CX + 8, g - 602), (CX - 118, g - 484), (CX + 124, g - 458)))
    body = (
        f'<ellipse cx="{CX}" cy="1150" rx="520" ry="114" fill="url(#aura)"/>' + bridge + path(rider, '#0f0d24')
        + path(walls, 'url(#b)') + path(roofs, '#15122f') + rims + flags + path(trees, '#110e28')
        + path(poly(rock) + 'Z', 'url(#r)') + path(facets, '#c9bbf0', ' fill-opacity="0.08"') + line(poly(rock), '#d9ccff', 0.45, 2.6)
        + ''.join(f'<rect x="{f(CX + dx - w / 2)}" y="{y}" width="{w}" height="3" rx="1.5" fill="#e6dcff" fill-opacity="{a}"/>' for dx, y, w, a in ((-250, 1190, 460, 0.5), (230, 1192, 470, 0.5), (-60, 1202, 620, 0.28), (90, 1214, 420, 0.18)))
        + path(gate, '#ffb763') + line(f'M{CX},{g - 60} V{g + 10} M{CX - 20},{g - 22} h40 M{CX - 20},{g - 4} h40', '#3a2430', 0.8, 2.4)
        + lights(spots, 'w', WARM, 21, 7, 14)
    )
    k = 0.8  # the number of the kingdom stands in the sky above the spires
    return svg(f'<g transform="translate({f(CX * (1 - k))} {f(1190 * (1 - k))}) scale({k})">{body}</g>', defs)


def bare_tree(rng, x, y, h, lean=0.0, depth=6):
    """A gnarled leafless tree as tapering limbs."""
    out = []

    def limb(x0, y0, ang, length, width, level):
        bend = rng.uniform(-0.3, 0.3)
        mx, my = x0 + math.cos(ang) * length * 0.5, y0 + math.sin(ang) * length * 0.5
        ang2 = ang + bend
        x1, y1 = mx + math.cos(ang2) * length * 0.5, my + math.sin(ang2) * length * 0.5
        nx, ny = -math.sin(ang), math.cos(ang)
        w1 = width * 0.62
        out.append(
            f'M{f(x0 - nx * width)},{f(y0 - ny * width)} Q{f(mx - nx * width * 0.8)},{f(my - ny * width * 0.8)} {f(x1 - nx * w1)},{f(y1 - ny * w1)} '
            f'L{f(x1 + nx * w1)},{f(y1 + ny * w1)} Q{f(mx + nx * width * 0.8)},{f(my + ny * width * 0.8)} {f(x0 + nx * width)},{f(y0 + ny * width)} Z '
        )
        if level == 0:
            return
        n = 2 if level > 1 or rng.random() < 0.6 else 3
        for k in range(n):
            spread = (k - (n - 1) / 2) * rng.uniform(0.75, 1.15)
            a = ang2 + spread + rng.uniform(-0.16, 0.16)
            a += 0.1 * (-math.pi / 2 - a)  # towards the light
            limb(x1, y1, a, length * rng.uniform(0.66, 0.84), w1, level - 1)

    limb(x, y, -math.pi / 2 + lean, h * 0.32, h * 0.036, depth)
    roots = ''.join(f'M{f(x - h * 0.03)},{f(y - h * 0.05)} Q{f(x + k * h * 0.05)},{f(y - h * 0.01)} {f(x + k * h * 0.12)},{f(y + h * 0.03)} L{f(x + k * h * 0.02)},{f(y + h * 0.03)} Z ' for k in (-1, 1))
    return ''.join(out) + roots


def raven(x, y, s, flip=1):
    def p(dx, dy):
        return f'{f(x + dx * s * flip)},{f(y + dy * s)}'

    return f'M{p(-30, 9)} L{p(-9, -6)} C{p(-3, -17)} {p(4, -25)} {p(12, -26)} C{p(18, -26)} {p(20, -22)} {p(30, -19)} L{p(20, -17)} C{p(20, -8)} {p(12, 2)} {p(1, 3)} L{p(-14, 6)} Z M{p(2, 2)} L{p(3, 11)} L{p(5, 11)} L{p(5, 1)} Z '


def moonlit_near(rng):
    """The shore in front: a bare tree with ravens, a broken arch, a lantern."""
    def ground(x):
        t = min(1.0, max(0.0, (abs(x - CX) - 420) / (CX - 420)))
        return 1366 - 190 * t * t * (3 - 2 * t)

    d = smooth([(x, ground(x) + rng.uniform(-9, 9)) for x in range(-60, W + 121, 110)])
    defs = vgrad('n', 1170, H, [(0, '#191535'), (0.5, '#121026'), (1, '#0d0c1a')]) + spot('w', '#ffb45c', 0.6) + vgrad('st', 860, 1240, [(0, '#2a244f'), (1, '#161330')])
    trees = bare_tree(rng, 250, ground(250) + 16, 820, 0.12) + bare_tree(rng, 40, ground(40) + 16, 560, -0.1, 5) + bare_tree(rng, 2480, ground(2480) + 16, 640, -0.14, 5)
    # the last arch of an abbey
    ax, ay = 2150, ground(2150) + 40
    ruin = f'M{ax - 130},{f(ay)} V{f(ay - 300)} l14,-16 l12,10 l12,-24 l16,8 V{f(ay - 330)} C{ax - 76},{f(ay - 420)} {ax - 24},{f(ay - 470)} {ax + 6},{f(ay - 486)} l18,10 l-6,22 C{ax - 10},{f(ay - 430)} {ax - 50},{f(ay - 392)} {ax - 52},{f(ay - 316)} V{f(ay + 120)} H{ax - 130} Z M{ax + 86},{f(ay)} V{f(ay - 210)} l12,-18 l14,12 l10,-20 l18,14 l12,-8 V{f(ay)} Z '
    tracery = f'M{ax - 52},{f(ay - 120)} h14 v120 h-14 Z M{ax + 60},{f(ay - 90)} h26 v90 h-26 Z '
    stones = ''.join(f'M{f(x - w / 2)},{f(ground(x) + 40)} v{f(-h - 34)} q{f(w / 2)},{f(-w * 0.7)} {f(w)},0 v{f(h + 34)} Z ' for x, w, h in ((1890, 40, 52), (1964, 34, 40), (2330, 44, 58)))
    # a lantern hanging from the tree
    lx, ly = 470, ground(470) - 150
    lantern = line(f'M{lx},{f(ground(470) + 10)} V{f(ly - 36)} Q{lx},{f(ly - 66)} {lx + 34},{f(ly - 60)} V{f(ly - 44)}', '#0d0b20', 1, 7) + f'<circle cx="{lx + 34}" cy="{f(ly - 14)}" r="90" fill="url(#w)"/>' + path(rect(lx + 22, ly - 32, 24, 34), '#ffd48c') + path(f'M{lx + 16},{f(ly - 32)} L{lx + 34},{f(ly - 50)} L{lx + 52},{f(ly - 32)} Z ' + rect(lx + 18, ly + 2, 32, 6) + rect(lx + 32, ly - 32, 4, 34), '#0d0b20')
    grass = ''.join(f'M{f(x)},{f(ground(x) + 12)} q{f(k)},{f(-h * 0.6)} {f(k * 2.2)},{f(-h)} q{f(-k * 0.6)},{f(h * 0.5)} {f(-k * 2.2 + 5)},{f(h)} Z ' for x, k, h in ((rng.uniform(-40, W + 40), rng.uniform(-9, 9), rng.uniform(16, 46)) for _ in range(190)) if abs(x - CX) > 300)
    birds = raven(610, ground(610) - 8, 1.0, 1) + raven(ax + 4, ay - 498, 1.15, -1) + raven(ax + 118, ay - 232, 0.95, -1)
    body = path(ruin + tracery, 'url(#st)') + line(ruin, '#c9bbf0', 0.28, 2) + path(stones, '#1f1a42') + path(trees, '#0d0b20') + path(birds, '#0a081a') + path(grass, '#120f28') + path(close_down(d), 'url(#n)') + line(d, '#c9bbf0', 0.2, 3) + lantern
    return svg(body, defs)


def moonlit_night_far(rng):
    body, defs = '', vgrad('f', 330, NH, [(0, '#211d42'), (1, '#131127')]) + vgrad('h', 520, NH, [(0, '#181530'), (1, '#111020')]) + spot('w', '#ffb45c', 0.32) + rgrad('g', TOWER_X, 400, 330, [(0, '#b9a4ea', 0.16), (1, '#b9a4ea', 0)])
    for x, top, half in ((110, 420, 230), (520, 380, 280), (960, 440, 240), (1400, 400, 260), (1800, 450, 200), (2420, 420, 260)):
        outline, left, right, spine = crag(rng, x, top, 660, half)
        body += path(outline, 'url(#f)') + path(poly([(x, top)] + right + list(reversed(spine))) + 'Z', '#b9a4ea', ' fill-opacity="0.035"')
    x, g = TOWER_X, 536
    walls, roofs = '', ''
    for dx, w, h, r in ((-62, 18, 96, 46), (60, 18, 84, 44), (-26, 20, 142, 56), (28, 20, 126, 54), (0, 24, 176, 66), (-96, 22, 52, 36), (96, 22, 56, 36)):
        a, b = spire(x + dx, g + 10, w, h, r)
        walls += a
        roofs += b
    walls += rect(x - 100, g - 26, 200, 40) + rect(x - 46, g - 86, 92, 96)
    hill = smooth([(px, 612 - 76 * math.exp(-(((px - x) / 240) ** 4)) + rng.uniform(-6, 6)) for px in range(-60, NW + 121, 110)])
    moon = f'<circle cx="{x}" cy="400" r="330" fill="url(#g)"/><circle cx="{x}" cy="400" r="118" fill="#cbbdf0" fill-opacity="0.12"/>'
    return nsvg(body + moon + path(walls + roofs, '#0c0a1a') + path(close_night(hill), 'url(#h)') + line(hill, '#b9a4ea', 0.1, 2) + lights([(x - 34, g - 60), (x + 26, g - 60), (x - 3, g - 130), (x - 3, g - 60)], 'w', '#ffc77e', 14, 5, 10), defs)


def moonlit_trees(rng, ground):
    out = ''.join(pine(rng, x, ground(x) + 10, 60 + 110 * t * rng.uniform(0.7, 1)) for x, t in edge_spots(rng, SIDES))
    return out + bare_tree(rng, 120, ground(120) + 10, 330, 0.1, 5) + bare_tree(rng, 2440, ground(2440) + 10, 300, -0.12, 5)


# =============================================================== wildwood – an old forest, an overgrown ruin, a stag

SUN_X = 1560


def crown(rng, x, y, r, n=7, flat=0.72):
    """A cloud of leaves: big lobes, a fine serrated edge."""
    k = 2 * max(14, round(r * 0.36))
    p1, p2 = rng.uniform(0, math.tau), rng.uniform(0, math.tau)
    leaf = 5.5 / r
    ring = []
    for i in range(k):
        t = math.tau * i / k
        bump = 1 + 0.09 * math.sin(t * n + p1) + 0.05 * math.sin(t * (n * 2 + 1) + p2) + (leaf if i % 2 else -leaf) * rng.uniform(0.5, 1.4)
        ring.append((x + math.cos(t) * r * bump, y + math.sin(t) * r * flat * bump))
    return poly(ring) + 'Z '


def trunk(rng, x, y, w, top=-40, lean=0.0, flare=1.0):
    """An old trunk from the ground (y) out of the picture, roots spread at its foot."""
    h = y - top
    def side(k):
        out = []
        for i in range(9):
            t = i / 8
            spread = w * (0.5 - 0.17 * t) + w * 0.62 * flare * math.exp(-t * 15)
            out.append((x + lean * h * t + k * spread + rng.uniform(-0.05, 0.05) * w, y - h * t))
        return out
    left, right = side(-1), side(1)
    return smooth(left) + ' L' + smooth(list(reversed(right)))[1:] + ' Z '


def fern(rng, x, y, h, k):
    """One frond bending to the side k, leaflets on both sides."""
    out, prev = '', None
    n = 11
    for i in range(n + 1):
        t = i / n
        cx, cy = x + k * h * 0.75 * t ** 1.5, y - h * (t - 0.28 * t * t * t)
        if prev:
            size = h * 0.2 * math.sin(math.pi * min(1, t * 0.9 + 0.12))
            for side in (-1, 1):
                out += f'M{f(prev[0])},{f(prev[1])} Q{f(cx + side * size * 0.6)},{f(cy - size * 0.5)} {f(cx + side * size + k * size * 0.3)},{f(cy - size * 0.12)} Q{f(cx + side * size * 0.4)},{f(cy + size * 0.12)} {f(cx)},{f(cy)} Z '
        prev = (cx, cy)
    return out


def ivy(rng, x, y, length, spread=10):
    """A hanging strand of small leaves."""
    out = ''
    step = 9
    for i in range(int(length / step)):
        ly = y + i * step
        lx = x + math.sin(i * 0.5 + x) * spread * 0.4
        r = 7.5 * (1 - 0.55 * i * step / length)
        k = -1 if i % 2 else 1
        out += f'M{f(lx)},{f(ly)} q{f(k * r * 1.6)},{f(-r * 0.8)} {f(k * r * 1.9)},{f(r * 0.6)} q{f(-k * r)},{f(r * 1.1)} {f(-k * r * 1.9)},{f(-r * 0.6)} Z '
    return out


def wild_sky(rng):
    defs = vgrad('s', 0, H, [(0, '#0a140c'), (0.18, '#14281a'), (0.34, '#2c4a2a'), (0.48, '#6a8744'), (0.6, '#b9bd62'), (0.7, '#ecdf96'), (1, '#f3e8ad')])
    defs += rgrad('g', SUN_X, 800, 980, [(0, '#fffbd9', 0.95), (0.18, '#fdf0a6', 0.6), (0.5, '#cfc45f', 0.2), (1, '#cfc45f', 0)])
    return svg(f'<rect width="{W}" height="{H}" fill="url(#s)"/><rect width="{W}" height="{H}" fill="url(#g)"/>', defs)


def wild_birds(rng):
    """Leaves in the air and a few birds – they drift with the clouds layer of the hero."""
    body = ''
    for _ in range(46):
        x, y, s, a = rng.uniform(200, W - 200), rng.uniform(420, 980), rng.uniform(4, 9), rng.uniform(0, 180)
        body += f'<path d="M{f(-s)},0 Q0,{f(-s * 0.8)} {f(s)},0 Q0,{f(s * 0.8)} {f(-s)},0 Z" transform="translate({f(x)} {f(y)}) rotate({f(a)})" fill="{rng.choice(["#e0b84a", "#d98a3a", "#c9cf62"])}" fill-opacity="{rng.uniform(0.5, 0.95):.2f}"/>'
    birds = ''.join(f'M{x},{y} q{f(13 * s)},{f(-13 * s)} {f(26 * s)},{f(-2 * s)} q{f(11 * s)},{f(-12 * s)} {f(26 * s)},{f(1 * s)} q{f(-14 * s)},{f(-4 * s)} {f(-25 * s)},{f(7 * s)} q{f(-11 * s)},{f(-10 * s)} {f(-27 * s)},{f(-6 * s)} Z ' for x, y, s in ((1330, 640, 0.9), (1400, 606, 0.7), (1290, 600, 0.6), (1476, 660, 0.55)))
    return svg(body + path(birds, '#3c5228'))


def wild_far(rng):
    """Pale trunks in the light of the clearing."""
    defs = vgrad('a', 300, 1050, [(0, '#6d8a48'), (0.6, '#b4b968'), (1, '#dcd48e')]) + vgrad('b', 260, 1060, [(0, '#43633a'), (0.6, '#83954e'), (1, '#b9b66c')]) + vgrad('h', 860, 1080, [(0, '#f1e7ab', 0), (1, '#f1e7ab', 0.85)])
    one = ''.join(trunk(rng, x, 1030 + rng.uniform(-10, 14), rng.uniform(20, 36), lean=rng.uniform(-0.03, 0.03), flare=0.5) for x in (60, 190, 330, 455, 610, 740, 865, 980, 1100, 1235, 1360, 1720, 1850, 1960, 2080, 2210, 2330, 2450, 2540))
    two = ''.join(trunk(rng, x, 1056 + rng.uniform(-10, 14), rng.uniform(40, 62), lean=rng.uniform(-0.03, 0.03), flare=0.6) for x in (-10, 262, 540, 800, 1030, 1900, 2140, 2400, 2590))
    limbs = ''.join(f'M{f(x)},{f(y)} q{f(k * 60)},-14 {f(k * 120)},{f(-70)} l{f(-k * 3)},-4 q{f(-k * 70)},{f(46)} {f(-k * 118)},{f(56)} Z ' for x, y, k in ((272, 640, 1), (546, 560, -1), (806, 610, 1), (1030, 540, -1), (1900, 580, 1), (2136, 640, -1), (2400, 560, -1)))
    leaves = ''.join(crown(rng, x, y, r) for x, y, r in ((rng.uniform(-40, W + 40), rng.uniform(180, 430), rng.uniform(90, 170)) for _ in range(34)) if not (1350 < x < 1760 and y > 330))
    return svg(path(one, 'url(#a)') + path(two + limbs, 'url(#b)') + path(leaves, '#33512e', ' fill-opacity="0.92"') + f'<rect y="860" width="{W}" height="230" fill="url(#h)"/><rect x="-60" y="1088" width="{W + 120}" height="{H}" fill="#d5cc86"/>', defs)


def wild_mid(rng):
    """The floor of the clearing, darker trunks, the canopy with ivy."""
    defs = vgrad('t', 200, 1130, [(0, '#1c3420'), (0.7, '#3c5a2e'), (1, '#5c7038')]) + vgrad('gr', 980, H, [(0, '#a7ab55'), (0.12, '#6f8640'), (0.4, '#2f4a26'), (1, '#0e140d')])
    floor = smooth([(-60, 1010), (260, 1040), (620, 1078), (1000, 1066), (1400, 1050), (1760, 1056), (2100, 1030), (2400, 1006), (W + 60, 990)])
    trunks = ''.join(trunk(rng, x, y, w, lean=l) for x, y, w, l in ((150, 1080, 92, 0.02), (520, 1096, 70, -0.03), (820, 1090, 50, 0.02), (2050, 1076, 60, -0.02), (2300, 1070, 84, 0.03)))
    limbs = ''.join(f'M{f(x)},{f(y)} q{f(k * 90)},-10 {f(k * 190)},{f(-96)} q{f(-k * 80)},{f(70)} {f(-k * 176)},{f(66 + 60)} Z ' for x, y, k in ((168, 560, 1), (508, 470, 1), (2040, 500, -1), (2316, 560, -1), (2300, 420, 1)))
    leaves = ''.join(crown(rng, x, y, r) for x, y, r in ((rng.uniform(-60, W + 60), rng.uniform(-40, 210), rng.uniform(110, 210)) for _ in range(40)))
    leaves += ''.join(crown(rng, x, y, r) for x, y, r in ((300, 330, 130), (620, 290, 120), (120, 380, 140), (2250, 330, 130), (1960, 300, 120), (2460, 390, 150), (830, 240, 100)))
    strands = ''.join(ivy(rng, x, y, n) for x, y, n in ((230, 420, 190), (330, 440, 130), (690, 370, 150), (1880, 380, 170), (2010, 400, 110), (2200, 430, 210), (2390, 500, 150), (1000, 250, 120), (1690, 250, 100)))
    ferns = ''.join(fern(rng, x, y, h, k) for x, y, h, k in ((rng.choice([rng.uniform(-20, 900), rng.uniform(1800, W + 20)]), rng.uniform(1056, 1120), rng.uniform(40, 86), rng.choice([-1, -0.5, 0.5, 1])) for _ in range(46)))
    lit = ''.join(line(f'M{f(x)},{f(y)} V{f(y0)}', '#e6dd8a', 0.35, 4) for x, y0, y in ((190, 420, 1000), (554, 380, 1010), (2012, 420, 1000), (2262, 440, 990)))
    return svg(path(trunks + limbs, 'url(#t)') + lit + path(close_down(floor), 'url(#gr)') + edge(floor, '#f3eaa6', 0.5) + path(ferns, '#3f5f2c') + path(leaves, '#182d1b') + path(strands, '#2a4726'), defs)


def stag(x, y, s, flip=1):
    """A stag looking up, standing on y."""
    def p(dx, dy):
        return f'{f(x + dx * s * flip)},{f(y + dy * s)}'

    body = (
        f'M{p(-62, -92)} C{p(-50, -104)} {p(-20, -100)} {p(6, -100)} C{p(22, -101)} {p(34, -112)} {p(42, -134)} C{p(46, -148)} {p(50, -160)} {p(58, -168)} '
        f'C{p(64, -174)} {p(76, -172)} {p(96, -160)} C{p(99, -157)} {p(97, -152)} {p(92, -152)} L{p(76, -150)} C{p(72, -132)} {p(68, -112)} {p(58, -94)} C{p(52, -80)} {p(46, -72)} {p(40, -66)} '
        f'L{p(41, -34)} L{p(38, 0)} L{p(30, 0)} L{p(32, -34)} L{p(27, -58)} C{p(4, -52)} {p(-20, -54)} {p(-34, -60)} L{p(-42, -44)} L{p(-38, -26)} L{p(-43, 0)} L{p(-51, 0)} L{p(-48, -26)} L{p(-56, -46)} L{p(-58, -66)} C{p(-66, -74)} {p(-68, -84)} {p(-62, -92)} Z '
        f'M{p(18, -60)} L{p(20, -32)} L{p(14, 0)} L{p(7, 0)} L{p(11, -32)} L{p(6, -58)} Z M{p(-46, -56)} L{p(-58, -40)} L{p(-56, -22)} L{p(-64, 0)} L{p(-71, 0)} L{p(-65, -24)} L{p(-68, -44)} L{p(-62, -66)} Z '
        f'M{p(-62, -94)} Q{p(-74, -92)} {p(-72, -78)} Q{p(-66, -82)} {p(-60, -84)} Z M{p(56, -166)} Q{p(42, -172)} {p(38, -182)} Q{p(52, -182)} {p(62, -170)} Z '
    )
    horn = ''
    for dx, tilt in ((60, -1), (66, 0.35)):
        horn += (
            f'M{p(dx, -170)} C{p(dx + tilt * 4, -190)} {p(dx + tilt * 30 - 4, -204)} {p(dx + tilt * 26, -240)} '
            f'M{p(dx + tilt * 5, -184)} Q{p(dx + 14, -192)} {p(dx + 20, -206)} M{p(dx + tilt * 17, -203)} Q{p(dx + tilt * 17 + 14, -212)} {p(dx + tilt * 17 + 17, -228)} '
            f'M{p(dx + tilt * 25, -222)} Q{p(dx + tilt * 38, -230)} {p(dx + tilt * 42, -246)} '
        )
    return body, horn


def wild_ruin(rng):
    """The overgrown castle over its stream: a broken tower, a gothic window, a bridge, a waterfall."""
    g = 1000
    stone, shade = '#56623f', '#2a3a24'
    defs = vgrad('st', 560, g + 60, [(0, '#8a8d5a'), (0.5, stone), (1, '#37482b')]) + vgrad('rk', 990, 1190, [(0, '#5a6f38'), (0.35, '#33482a'), (0.7, '#2c4426', 0.85), (1, '#2a4024', 0)]) + vgrad('wa', 1050, 1260, [(0, '#fbf8dc', 0.95), (1, '#cfe0c0', 0.5)])
    defs += vgrad('po', 1200, 1400, [(0, '#b9cba0'), (0.3, '#5d7f5a'), (1, '#142016')]) + rgrad('aura', SUN_X, 830, 420, [(0, '#fff8c8', 0.5), (1, '#fff8c8', 0)]) + spot('w', '#ffd36a', 0.6)
    x = 1560
    # the great tower, broken open at the top
    tower = f'M{x - 86},{g + 40} V{g - 330} l12,-22 l10,14 l14,-40 l16,12 l8,-30 l18,26 l14,-10 l10,34 l16,-6 l10,30 l16,-14 l12,24 V{g + 40} Z '
    courses = ''.join(f'M{f(x - 84 + rng.uniform(0, 120))},{f(yy)} h{f(rng.uniform(16, 40))} ' for yy in range(g - 300, g + 20, 13) for _ in range(2))
    slits = [(x - 34, g - 236), (x + 22, g - 180), (x - 26, g - 116)]
    # the wall of the great hall with its window
    wx = x - 300
    hall = f'M{wx - 150},{g + 40} V{g - 120} l16,-14 l14,10 l12,-26 l22,8 l10,-36 l24,-14 L{wx},{g - 262} L{wx + 60},{g - 214} l18,16 l14,-8 l14,26 l26,4 l14,20 L{wx + 226},{g - 120} V{g + 40} Z '
    window_hole = gothic(wx - 58, g - 14, 116, 190, 0.5)
    tracery = f'M{wx},{g - 14} V{g - 124} M{wx - 58},{g - 100} C{wx - 58},{g - 150} {wx - 10},{g - 150} {wx},{g - 118} C{wx + 10},{g - 150} {wx + 58},{g - 150} {wx + 58},{g - 100}'
    rosette = f'<circle cx="{wx}" cy="{g - 160}" r="17" fill="none" stroke="{shade}" stroke-width="6"/>'
    # a lower tower on the right with a tree growing out of it
    lx = x + 250
    low = f'M{lx - 60},{g + 50} V{g - 130} l10,-14 l12,10 l14,-18 l12,14 l18,-8 l14,16 l16,-10 l14,10 V{g + 50} Z ' + rect(x + 80, g - 46, 120, 100) + merlons(x + 84, g - 46, 104, 15, 12, 14)
    gate = gothic(x + 118, g + 30, 46, 70, 0.5)
    # the rock, the stream and the bridge in front
    rock = smooth([(x - 640, 1180), (x - 540, 1080), (x - 450, g + 40), (x - 300, g + 22), (x - 120, g + 30), (x + 60, g + 26), (x + 210, g + 34), (x + 330, g + 50), (x + 440, 1100), (x + 560, 1180)])
    fx = x - 40
    fall = f'M{fx - 34},{g + 30} C{fx - 38},{g + 90} {fx - 52},{g + 160} {fx - 62},{g + 236} H{fx + 62} C{fx + 50},{g + 160} {fx + 38},{g + 90} {fx + 34},{g + 30} Z'
    strands = ''.join(f'M{f(fx - 26 + k * 9)},{g + 34} Q{f(fx - 30 + k * 10)},{g + 130} {f(fx - 50 + k * 17)},{g + 232} ' for k in range(7))
    shore = smooth([(fx - 560, 1420), (fx - 470, 1330), (fx - 390, 1276), (fx - 230, 1246), (fx - 60, g + 226), (fx + 90, g + 226), (fx + 270, 1244), (fx + 420, 1272), (fx + 520, 1326), (fx + 600, 1420)])
    pool = path(shore + f' V{H} H{fx - 560} Z', 'url(#po)') + line(shore, '#f0edb4', 0.35, 3)
    pool += ''.join(path(f'M{f(a - w)},{f(b)} Q{f(a - w * 0.7)},{f(b - w * 0.8)} {f(a)},{f(b - w * 0.75)} Q{f(a + w * 0.8)},{f(b - w * 0.7)} {f(a + w)},{f(b)} Z', c) for a, b, w, c in ((fx - 420, 1304, 34, '#26391f'), (fx - 372, 1290, 22, '#33482a'), (fx + 438, 1296, 38, '#26391f'), (fx + 388, 1276, 24, '#33482a'), (fx - 250, 1258, 20, '#33482a')))
    spray = ''.join(f'<circle cx="{f(fx + rng.gauss(0, 46))}" cy="{f(g + 226 + rng.uniform(-22, 10))}" r="{f(rng.uniform(4, 15))}" fill="#fbf8dc" fill-opacity="{rng.uniform(0.12, 0.4):.2f}"/>' for _ in range(34))
    glints = ''.join(f'<rect x="{f(fx + rng.gauss(0, 170))}" y="{f(g + 240 + 130 * rng.random())}" width="{f(rng.uniform(24, 110))}" height="2.8" rx="1.4" fill="#f6f2c8" fill-opacity="{rng.uniform(0.12, 0.5):.2f}"/>' for _ in range(54))
    bridge = f'M{fx - 190},{g + 62} Q{fx},{g - 22} {fx + 190},{g + 62} V{g + 96} H{fx + 112} C{fx + 96},{g + 40} {fx - 96},{g + 40} {fx - 112},{g + 96} H{fx - 190} Z '
    parapet = f'M{fx - 190},{g + 48} Q{fx},{g - 38} {fx + 190},{g + 48} L{fx + 190},{g + 60} Q{fx},{g - 24} {fx - 190},{g + 60} Z '
    # everything grows over it
    moss = ''.join(crown(rng, a, b, r, 7, 0.6) for a, b, r in ((x - 70, g - 344, 40), (x + 50, g - 338, 34), (wx - 120, g - 130, 40), (wx + 10, g - 256, 36), (wx + 120, g - 196, 34), (lx - 10, g - 142, 34), (lx + 40, g - 130, 30), (x + 88, g - 60, 28), (fx - 170, g + 50, 36), (fx + 176, g + 52, 40), (x - 470, g + 48, 60), (x + 400, g + 74, 64)))
    strips = ''.join(ivy(rng, a, b, n) for a, b, n in ((x - 74, g - 330, 210), (x - 58, g - 330, 130), (x + 58, g - 326, 180), (x + 76, g - 320, 250), (wx - 130, g - 120, 130), (wx - 104, g - 124, 80), (wx + 78, g - 200, 170), (wx + 100, g - 190, 110), (lx - 44, g - 130, 140), (lx + 48, g - 128, 120), (fx - 150, g + 70, 60), (fx + 140, g + 70, 70)))
    young = trunk(rng, lx + 10, g - 128, 13, g - 300, 0.03, 0.4) + ''.join(crown(rng, lx + a, g + b, r) for a, b, r in ((14, -310, 62), (-26, -276, 44), (56, -280, 46)))
    # the stag on its rock, left of the light
    sx, sy = 1010, 1086
    ledge = smooth([(sx - 260, 1200), (sx - 170, 1116), (sx - 90, sy + 6), (sx + 60, sy), (sx + 140, 1112), (sx + 220, 1200)])
    deer, horn = stag(sx, sy + 4, 1.0, 1)
    body = (
        f'<circle cx="{SUN_X}" cy="830" r="420" fill="url(#aura)"/>' + path(young, '#3b5a2c') + path(hall + window_hole, 'url(#st)', ' fill-rule="evenodd"') + line(tracery, shade, 1, 7) + rosette
        + path(tower + low, 'url(#st)') + line(courses, shade, 0.4, 2.4) + path(''.join(gothic(a, b + 34, 14, 34, 0.55) for a, b in slits) + gate, '#1c2a1a')
        + line(f'M{x + 86},{g + 20} V{g - 320} M{wx + 60},{g - 214} L{wx},{g - 262} M{lx + 60},{g + 20} V{g - 126}', '#fdf3b0', 0.6, 3)
        + path(rock + ' Z', 'url(#rk)') + edge(rock, '#e9e39a', 0.2) + path(fall, 'url(#wa)') + line(strands, '#ffffff', 0.6, 2.4) + pool + spray + glints
        + path(bridge, '#4b5a38') + path(parapet, '#7b8050') + line(f'M{fx - 190},{g + 48} Q{fx},{g - 38} {fx + 190},{g + 48}', '#f6efac', 0.7, 2.6)
        + path(moss, '#4d6e30') + path(strips, '#36542a')
        + path(ledge + ' Z', 'url(#rk)') + edge(ledge, '#e9e39a', 0.2) + path(deer, '#2b2415') + line(horn, '#2b2415', 1, 4.4) + line(f'M{sx + 42},{sy - 130} C{sx + 46},{sy - 144} {sx + 50},{sy - 156} {sx + 58},{sy - 164} C{sx + 64},{sy - 170} {sx + 76},{sy - 168} {sx + 96},{sy - 156}', '#f6e9a0', 0.8, 2.4)
    )
    # the sun through the crowns, in front of the ruin
    for i, (dx, w, lean, a) in enumerate(((-520, 70, -620, 0.2), (-330, 110, -480, 0.26), (-120, 80, -330, 0.24), (60, 130, -210, 0.28), (300, 70, -60, 0.2))):
        defs += f'<linearGradient id="r{i}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff6bd" stop-opacity="0"/><stop offset="0.3" stop-color="#fff6bd" stop-opacity="{a}"/><stop offset="1" stop-color="#fff6bd" stop-opacity="0"/></linearGradient>'
        x0 = SUN_X + dx + 420
        body += path(pts((x0, 150), (x0 + w, 150), (x0 + w * 2.1 + lean, 1120), (x0 + lean, 1120)), f'url(#r{i})')
    return svg(body, defs)


def mushroom(x, y, s, color='#d9643a'):
    return (
        path(f'M{f(x - 5 * s)},{f(y)} Q{f(x - 3 * s)},{f(y - 14 * s)} {f(x - 4 * s)},{f(y - 24 * s)} H{f(x + 4 * s)} Q{f(x + 3 * s)},{f(y - 14 * s)} {f(x + 5 * s)},{f(y)} Z', '#d8cfa0')
        + path(f'M{f(x - 19 * s)},{f(y - 20 * s)} Q{f(x - 16 * s)},{f(y - 42 * s)} {f(x)},{f(y - 43 * s)} Q{f(x + 16 * s)},{f(y - 42 * s)} {f(x + 19 * s)},{f(y - 20 * s)} Q{f(x)},{f(y - 25 * s)} {f(x - 19 * s)},{f(y - 20 * s)} Z', color)
        + ''.join(f'<circle cx="{f(x + a * s)}" cy="{f(y - b * s)}" r="{f(c * s)}" fill="#f3e6c0"/>' for a, b, c in ((-8, 31, 2.6), (2, 36, 3), (9, 29, 2.2)))
    )


def wild_near(rng):
    """Two giants at the edges with their roots, ferns, mushrooms, fireflies."""
    def ground(x):
        t = min(1.0, max(0.0, (abs(x - CX) - 380) / (CX - 380)))
        return 1372 - 170 * t * t * (3 - 2 * t)

    d = smooth([(x, ground(x) + rng.uniform(-10, 10)) for x in range(-60, W + 121, 110)])
    defs = vgrad('n', 1190, H, [(0, '#1a2b19'), (0.5, '#121c11'), (1, '#0e140d')]) + spot('fy', '#e9f07a', 0.75)
    defs += '<linearGradient id="b" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#060b06"/><stop offset=".7" stop-color="#101a10"/><stop offset="1" stop-color="#2d3f20"/></linearGradient>'
    left = trunk(rng, 60, 1330, 300, -60, 0.02, 1.25) + f'M170,560 C300,540 420,470 540,330 C470,480 380,600 190,660 Z M150,300 C250,250 330,150 380,-20 L430,-20 C380,170 290,330 160,390 Z '
    right = trunk(rng, 60, 1330, 270, -60, 0.02, 1.25) + 'M160,470 C260,450 360,380 430,250 C390,420 320,520 176,570 Z '
    bark = ''.join(line(f'M{f(x)},{f(1290)} C{f(x + 6)},900 {f(x - 8)},500 {f(x + 14)},-40', '#050905', 0.8, 6) for x in (-10, 34, 78, 122))
    body = f'<g>{path(left, "url(#b)")}{bark}</g><g transform="translate({W} 0) scale(-1 1)">{path(right, "url(#b)")}{bark}</g>'
    leaves = ''.join(crown(rng, x, y, r) for x, y, r in ((40, 60, 230), (330, 10, 200), (600, -60, 190), (900, -110, 170), (500, 300, 80), (420, 190, 100), (2520, 40, 240), (2230, 0, 200), (1960, -60, 190), (1660, -110, 170), (2140, 230, 90), (2240, 160, 100)))
    strands = ''.join(ivy(rng, x, y, n, 14) for x, y, n in ((300, 170, 300), (380, 260, 220), (520, 350, 150), (610, 110, 200), (2170, 150, 260), (2260, 250, 200), (2100, 280, 130), (1950, 110, 170)))
    ferns = ''.join(fern(rng, x, ground(x) + 14, h, k) for x, h, k in ((rng.choice([rng.uniform(100, 900), rng.uniform(1680, 2480)]), rng.uniform(90, 200), rng.choice([-1, -0.6, 0.6, 1])) for _ in range(40)))
    moss = line(f'M196,1180 C176,1000 168,800 176,660 M{W - 184},1180 C{W - 168},1000 {W - 160},760 {W - 166},570', '#a9b84e', 0.35, 9)
    caps = ''.join(mushroom(x, ground(x) + 6, s, c) for x, s, c in ((452, 1.25, '#d9643a'), (500, 0.85, '#d9643a'), (414, 0.7, '#e8a24a'), (2064, 1.15, '#e8a24a'), (2110, 0.8, '#d9643a'), (2020, 0.65, '#e8a24a')))
    flies = ''.join(f'<circle cx="{f(x)}" cy="{f(y)}" r="{f(r * 7)}" fill="url(#fy)"/><circle cx="{f(x)}" cy="{f(y)}" r="{f(r)}" fill="#fbffb8"/>' for x, y, r in ((rng.choice([rng.uniform(240, 1000), rng.uniform(1560, 2320)]), rng.uniform(820, 1290), rng.uniform(1.8, 3.6)) for _ in range(38)))
    return svg(body + moss + path(leaves, '#0b150c') + path(strands, '#12210f') + path(ferns, '#16260f') + path(close_down(d), 'url(#n)') + edge(d, '#cfd66b', 0.16) + caps + flies, defs)


def wild_night_far(rng):
    defs = vgrad('t', 0, NH, [(0, '#0f170e'), (1, '#1d2b19')]) + vgrad('h', 520, NH, [(0, '#182415'), (1, '#121b11')]) + spot('w', '#ffd36a', 0.34) + rgrad('g', TOWER_X, 430, 330, [(0, '#c9d36b', 0.13), (1, '#c9d36b', 0)])
    trunks = ''.join(trunk(rng, x, 640, w, -30, rng.uniform(-0.03, 0.03), 0.5) for x, w in ((40, 46), (210, 30), (380, 54), (600, 28), (820, 40), (1010, 26), (1240, 48), (1430, 28), (1640, 42), (1820, 28), (2420, 46), (2540, 34)))
    x, g = TOWER_X, 546
    hill = smooth([(px, 612 - 66 * math.exp(-(((px - x) / 270) ** 4)) + rng.uniform(-6, 6)) for px in range(-60, NW + 121, 110)])
    ruin = f'M{x - 34},{g + 10} V{g - 128} l6,-10 l8,7 l8,-18 l9,11 l9,-6 l8,16 l10,-5 l8,12 V{g + 10} Z M{x - 150},{g + 10} V{g - 40} l12,-12 l10,8 l12,-26 L{x - 90},{g - 92} l22,22 l12,-4 V{g + 10} Z ' + rect(x + 32, g - 30, 90, 42) + merlons(x + 32, g - 30, 90, 9, 7, 8)
    hole = gothic(x - 112, g - 8, 34, 58, 0.5)
    return nsvg(path(trunks, 'url(#t)') + f'<circle cx="{x}" cy="430" r="330" fill="url(#g)"/>' + path(ruin + hole, '#0a110a', ' fill-rule="evenodd"') + path(close_night(hill), 'url(#h)') + line(hill, '#c9d36b', 0.1, 2) + lights([(x - 8, g - 92), (x + 8, g - 50)], 'w', '#ffdf8a', 14, 5, 10), defs)


def wild_night_near(rng):
    """Ferns and roots at the edges, fireflies; ends in the footer's colour."""
    def ground(x):
        return 630 - 30 * math.sin(x / 390)

    d = smooth([(x, ground(x) + rng.uniform(-8, 8)) for x in range(-60, NW + 121, 110)])
    defs = vgrad('n', 560, NH, [(0, '#131c12'), (1, '#192418')]) + spot('fy', '#e9f07a', 0.4)
    ferns = ''.join(fern(rng, x, ground(x) + 12, 50 + 110 * t, rng.choice([-1, -0.6, 0.6, 1])) for x, t in edge_spots(rng, ((-20, 760, 22, 0), (2200, NW + 20, 12, NW))))
    big = trunk(rng, 20, ground(20) + 30, 120, -40, 0.03, 1.2) + trunk(rng, NW - 30, ground(NW) + 30, 100, -40, -0.03, 1.2)
    flies = ''.join(f'<circle cx="{f(x)}" cy="{f(y)}" r="13" fill="url(#fy)"/><circle cx="{f(x)}" cy="{f(y)}" r="1.9" fill="#f3f7a8" fill-opacity="0.75"/>' for x, y in ((rng.choice([rng.uniform(60, 620), rng.uniform(1900, 2500)]), rng.uniform(420, 610)) for _ in range(18)))
    return nsvg(path(big, '#0b120a') + path(ferns, '#0c140b') + path(close_night(d), 'url(#n)') + line(d, '#c9d36b', 0.08, 2) + flies, defs)


MEDIEVAL = {
    'throne': {
        'page': '#150a0e',
        'hero': [throne_vault, throne_dust, throne_apse, throne_nave, throne_seat, throne_near],
        'far': throne_night_far,
        'near': throne_night_near,
    },
    'moonlit': {
        'page': '#0d0c1a',
        'hero': [moonlit_sky, moonlit_clouds, moonlit_far, moonlit_mid, moonlit_castle, moonlit_near],
        'far': moonlit_night_far,
        'near': (moonlit_trees, '#121024', '#17142b', '#0a0918', '#b9a4ea'),
    },
    'wildwood': {
        'page': '#0e140d',
        'hero': [wild_sky, wild_birds, wild_far, wild_mid, wild_ruin, wild_near],
        'far': wild_night_far,
        'near': wild_night_near,
    },
}

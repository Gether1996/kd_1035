"""The medieval worlds of the switchable designs (docs/dizajny.md; Gether 22. 12. 2026: "univerzálne, nie ku krajine, skôr
medieval alebo hrady", then "jednoduché a nedistractovať": few shapes, few colours):

  throne    a dark hall: plain arches, one tall window, the throne as a silhouette against it
  moonlit   a many-towered castle on a crag before a huge moon, a long stone bridge over the lake
  wildwood  an old forest: sun through the crowns, an overgrown ruin with a waterfall, a stag
  mist      a keep on a hill above the fog: greys and one red pennant

The same layers as the other designs; designs.py writes them (its docstring has the command).
"""

import math

from designs import SIDES, TOWER_X, edge, edge_spots, lights, line, path, spot, stars
from generate import CX, H, NH, NW, W, close_down, close_night, cone, f, merlons, nsvg, pine, poly, rect, rgrad, ridge, smooth, svg, vgrad

# =============================================================== throne – one-point perspective of a gothic hall

HY, EYE, F = 960, 1.7, 1000  # horizon, eye height and focal length of the hall
NAVE, SPRING, CROWN = 6.2, 8.5, 14.5  # half width, height of the capitals, height of the vault
BAYS = [4.6, 6.2, 8.2, 10.8, 14, 17.8, 22]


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


def crown_mark(cx, y, s):
    return f'M{f(cx - 11 * s)},{f(y)} L{f(cx - 14 * s)},{f(y - 15 * s)} L{f(cx - 6 * s)},{f(y - 8 * s)} L{f(cx)},{f(y - 19 * s)} L{f(cx + 6 * s)},{f(y - 8 * s)} L{f(cx + 14 * s)},{f(y - 15 * s)} L{f(cx + 11 * s)},{f(y)} Z M{f(cx - 11 * s)},{f(y + 2.5 * s)} h{f(22 * s)} v{f(4 * s)} h{f(-22 * s)} Z '


def mix(a, b, t):
    pa, pb = (tuple(int(c[i : i + 2], 16) for i in (1, 3, 5)) for c in (a, b))
    return '#' + ''.join(f'{round(x + (y - x) * t):02x}' for x, y in zip(pa, pb))


def throne_vault(rng):
    """The hall itself: plain pointed arches one behind the other, lighter towards the window at its end."""
    defs = rgrad('g', CX, 760, 820, [(0, '#f0b98c', 0.3), (0.45, '#c06a50', 0.1), (1, '#c06a50', 0)])
    body = f'<rect width="{W}" height="{H}" fill="#12080c"/>'
    for i, z in enumerate(BAYS):
        t = i / (len(BAYS) - 1)
        body += path(nave_arch(z), mix('#190b10', '#4a2126', t)) + line(nave_arch(z, False), mix('#5a2f30', '#b9795c', t), 0.45, f(max(1.6, 14 / z)))
    return svg(body + f'<rect width="{W}" height="{H}" fill="url(#g)"/>', defs)


def throne_dust(rng):
    """A little dust in the light – it drifts with the clouds layer of the hero."""
    return svg(''.join(
        f'<circle cx="{f(rng.gauss(CX, 300))}" cy="{f(rng.uniform(320, 720))}" r="{rng.choice([1.2, 1.6, 2])}" fill="#ffe0b8" fill-opacity="{rng.uniform(0.12, 0.35):.2f}"/>' for _ in range(26)
    ))


def throne_apse(rng):
    """The end wall with one tall window: the only light of the hall."""
    defs = vgrad('w', 380, 1010, [(0, '#3a191f'), (1, '#5c2d2c')]) + rgrad('g', CX, 700, 400, [(0, '#ffe2b8', 0.55), (0.5, '#e89a6c', 0.16), (1, '#e89a6c', 0)])
    defs += vgrad('l', 480, 900, [(0, '#fff3d8'), (0.6, '#f3cf9c'), (1, '#c98a66')])
    w, h = 168, 420
    frame, pane = gothic(CX - w / 2 - 12, 906, w + 24, h + 24, 0.62), gothic(CX - w / 2, 896, w, h, 0.62)
    body = path(nave_arch(22), 'url(#w)') + f'<circle cx="{CX}" cy="700" r="400" fill="url(#g)"/>' + path(frame, '#2a1015') + path(pane, 'url(#l)')
    body += path(rect(CX - 30, 520, 5, 376) + rect(CX + 25, 520, 5, 376) + rect(CX - w / 2, 700, w, 5), '#2a1015')
    return svg(body, defs)


def throne_nave(rng):
    """The walls with their openings, plain columns, the floor and a narrow carpet; one pair of banners."""
    defs = vgrad('fl', 1000, H, [(0, '#552a2a'), (0.2, '#351a1e'), (0.6, '#1c0d12'), (1, '#150a0e')]) + vgrad('ca', 1040, H, [(0, '#8f3038'), (0.4, '#641c28'), (1, '#2e0e16')])
    defs += rgrad('p', CX, 1040, 520, [(0, '#f3cf9c', 0.3), (1, '#f3cf9c', 0)], sy=0.24)
    x0, yf = at(-NAVE, 0, 22)
    body = path(pts((x0, yf), (2 * CX - x0, yf), at(NAVE + 6, 0, 2), at(-NAVE - 6, 0, 2)), 'url(#fl)')
    body += f'<rect x="-60" y="1200" width="{W + 120}" height="{H - 1200}" fill="url(#fl)"/>'
    body += path(pts(at(-1.2, 0, 18), at(1.2, 0, 18), at(1.2, 0, 1.9), at(-1.2, 0, 1.9)), 'url(#ca)') + f'<ellipse cx="{CX}" cy="1040" rx="520" ry="125" fill="url(#p)"/>'
    for i in range(len(BAYS) - 1, 0, -1):
        z1, z0 = BAYS[i], BAYS[i - 1]  # far and near column of the bay
        t = (i - 1) / (len(BAYS) - 2)
        for s in (-1, 1):
            zm, zi, zo = 2 * z0 * z1 / (z0 + z1), z0 + (z1 - z0) * 0.16, z1 - (z1 - z0) * 0.16
            body += path(pts(at(s * NAVE, 0, z1), at(s * NAVE, SPRING, z1), at(s * NAVE, SPRING, z0), at(s * NAVE, 0, z0)), mix('#1c0d12', '#54292b', t))
            (ax, ay), (bx, by) = at(s * NAVE, 0, zi), at(s * NAVE, 0, zo)
            sa, sb = at(s * NAVE, 4.4, zi)[1], at(s * NAVE, 4.4, zo)[1]
            mx, my = at(s * NAVE, 6.8, zm)
            body += path(
                f'M{f(ax)},{f(ay)} V{f(sa)} C{f(ax)},{f(sa - (sa - my) * 0.6)} {f(mx + (ax - mx) * 0.4)},{f(my + (sa - my) * 0.05)} {f(mx)},{f(my)} '
                f'C{f(mx + (bx - mx) * 0.4)},{f(my + (sb - my) * 0.05)} {f(bx)},{f(sb - (sb - my) * 0.6)} {f(bx)},{f(sb)} V{f(by)} Z', mix('#12080c', '#34181d', t))
        for s in (-1, 1):
            (px, base), (_, cap) = at(s * NAVE, 0, z1), at(s * NAVE, SPRING, z1)
            u = F / z1
            lit = px + (0.1 if s < 0 else -0.4) * u  # the side facing the window
            body += path(rect(px - 0.4 * u, cap, 0.8 * u, base - cap), mix('#241116', '#6e3a35', t)) + path(rect(lit, cap, 0.3 * u, base - cap), mix('#331a1c', '#96573f', t))
            body += path(rect(px - 0.56 * u, base - 0.4 * u, 1.12 * u, 0.4 * u) + rect(px - 0.56 * u, cap - 0.1 * u, 1.12 * u, 0.3 * u), mix('#331a1c', '#8a5040', t))
            if i == 2:
                (cx, y), w, h = at(s * (NAVE - 0.9), 7.4, z1), 1.1 * u, 3.6 * u
                body += path(f'M{f(cx - w / 2)},{f(y)} h{f(w)} v{f(h)} l{f(-w / 2)},{f(-w * 0.3)} l{f(-w / 2)},{f(w * 0.3)} Z', '#6d2030') + path(rect(cx - w * 0.58, y - 0.07 * u, w * 1.16, 0.07 * u), '#a8764c')
    return svg(body, defs)


def throne_seat(rng):
    """The throne on its steps, a silhouette against the window."""
    defs = vgrad('st', 1000, 1076, [(0, '#6a3834'), (1, '#331a1d')])
    body, g = '', 1008
    for w, y in ((440, 1052), (370, 1030), (300, 1008)):
        body += path(rect(CX - w / 2, y, w, 24), 'url(#st)') + path(rect(CX - w / 2, y, w, 3), '#c98f68', ' fill-opacity="0.8"')
    back = f'M{CX - 50},{g} V{g - 190} L{CX - 42},{g - 208} L{CX - 34},{g - 190} V{g - 196} Q{CX - 28},{g - 232} {CX},{g - 254} Q{CX + 28},{g - 232} {CX + 34},{g - 196} V{g - 190} L{CX + 42},{g - 208} L{CX + 50},{g - 190} V{g} Z'
    seat = rect(CX - 70, g - 72, 20, 72) + rect(CX + 50, g - 72, 20, 72) + rect(CX - 70, g - 40, 140, 40)
    body += path(back + ' ' + seat, '#2a1016') + path(f'M{CX - 26},{g - 44} V{g - 180} Q{CX - 20},{g - 208} {CX},{g - 222} Q{CX + 20},{g - 208} {CX + 26},{g - 180} V{g - 44} Z', '#6d2030')
    body += line(back, '#f0c48c', 0.6, 2) + path(rect(CX - 74, g - 78, 28, 7) + rect(CX + 46, g - 78, 28, 7), '#c98f5c')
    return svg(body, defs)


def throne_near(rng):
    """A plain column at each edge and the last of the floor."""
    defs = vgrad('n', 1180, H, [(0, '#1c0d12'), (1, '#150a0e')])
    defs += '<linearGradient id="co" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#0d0508"/><stop offset=".7" stop-color="#1c0c11"/><stop offset="1" stop-color="#34191c"/></linearGradient>'
    body = ''
    for s in (-1, 1):
        flip = '' if s < 0 else f' transform="translate({W} 0) scale(-1 1)"'
        body += f'<g{flip}>' + path(rect(-60, -20, 250, 1290), 'url(#co)') + path(rect(-60, 1190, 276, 90), '#1c0c11') + '</g>'
    floor = poly([(-60, 1262), (420, 1256), (1280, 1300), (2140, 1256), (W + 60, 1262)])
    return svg(body + path(close_down(floor), 'url(#n)'), defs)


def throne_night_far(rng):
    """Behind the pages: a dark arcade, a dim window at the landmark."""
    defs = rgrad('g', TOWER_X, 440, 230, [(0, '#e89a6c', 0.13), (1, '#e89a6c', 0)])
    body, step = '', 256
    for i in range(-1, 11):
        x = TOWER_X - 128 + (i - 8) * step
        body += path(gothic(x + 34, NH, step - 68, 500, 0.62), '#1b0e13') + line(gothic(x + 34, NH, step - 68, 500, 0.62), '#c98a6a', 0.07, 2)
    body += f'<circle cx="{TOWER_X}" cy="440" r="230" fill="url(#g)"/>' + path(gothic(TOWER_X - 36, 580, 72, 270, 0.62), '#e8b98c', ' fill-opacity="0.12"')
    return nsvg(body, defs)


def throne_night_near(rng):
    """A low wall along the bottom; ends in the footer's colour."""
    defs = vgrad('n', 600, NH, [(0, '#1b0d12'), (1, '#221218')])
    return nsvg(path(rect(-60, 612, NW + 120, NH), 'url(#n)') + line(f'M-60,612 H{NW + 60}', '#c98a6a', 0.1, 2), defs)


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


# =============================================================== mist – a keep on a hill above the fog

FOG, STONE = '#c3c8cb', '#24282e'


def haze(gid, y0, y1, opacity):
    """(defs, body) of fog lying in a valley: thickest at y1."""
    return vgrad(gid, y0, y1, [(0, FOG, 0), (1, FOG, opacity)]), f'<rect y="{y0}" width="{W}" height="{H - y0}" fill="url(#{gid})"/>'


def mist_sky(rng):
    defs = vgrad('s', 0, H, [(0, '#111418'), (0.26, '#23282e'), (0.46, '#4a525a'), (0.6, '#858d93'), (0.7, '#b9bebf'), (1, '#c9cccb')])
    defs += rgrad('g', CX, 700, 620, [(0, '#f6f1e4', 0.5), (0.5, '#e5e1d6', 0.14), (1, '#e5e1d6', 0)]) + rgrad('sun', CX, 700, 190, [(0, '#fbf6e8', 0.9), (0.94, '#f3eee0', 0.75), (1, '#f3eee0', 0)])
    return svg(f'<rect width="{W}" height="{H}" fill="url(#s)"/><rect width="{W}" height="{H}" fill="url(#g)"/><circle cx="{CX}" cy="700" r="190" fill="url(#sun)"/>', defs)


def mist_veils(rng):
    """Long thin veils of fog – they drift with the clouds layer of the hero."""
    defs = '<radialGradient id="v"><stop offset="0" stop-color="#dfe2e2" stop-opacity=".34"/><stop offset="1" stop-color="#dfe2e2" stop-opacity="0"/></radialGradient>'
    return svg(''.join(f'<ellipse cx="{x}" cy="{y}" rx="{rx}" ry="{ry}" fill="url(#v)"/>' for x, y, rx, ry in ((520, 600, 760, 46), (1980, 660, 820, 52), (1240, 780, 900, 44), (2300, 470, 560, 30))), defs)


def mist_far(rng):
    d0, b0 = haze('a', 760, 980, 0.6)
    back, front = poly(ridge(rng, 740, 110, 0.5, 7)), poly(ridge(rng, 850, 80, 0.5, 7))
    return svg(path(close_down(back), '#949ca2') + path(close_down(front), '#79828a') + b0, d0)


def mist_mid(rng):
    points = smooth([(x, 960 + 34 * math.sin(x / 300 + 1.2) + 26 * math.sin(x / 137)) for x in range(-60, W + 121, 90)])
    trees = ''.join(pine(rng, x, 975 + 34 * math.sin(x / 300 + 1.2) + 26 * math.sin(x / 137), rng.uniform(46, 84)) for x in [*range(-20, 760, 38), *range(1820, W + 20, 38)])
    d0, b0 = haze('a', 930, 1130, 0.5)
    return svg(path(close_down(points) + trees, '#5a636b') + b0, d0)


def mound(x, cx, flat, slope, height):
    """The height of a hill with a level top `flat` to either side – the whole castle stands on it."""
    return height * math.exp(-((max(0, abs(x - cx) - flat) / slope) ** 2))


def keep(x, g, s):
    """A square keep between two lower towers: (walls, windows)."""
    walls = ''
    for dx, w, h in ((-150, 74, 170), (76, 74, 150), (-52, 104, 290)):
        walls += rect(x + dx * s, g - h * s, w * s, h * s + 40) + rect(x + (dx - 7) * s, g - (h + 18) * s, (w + 14) * s, 20 * s) + merlons(x + (dx - 7) * s, g - (h + 17) * s, (w + 14) * s, 15 * s, 10 * s, 14 * s)
    walls += rect(x - 230 * s, g - 84 * s, 460 * s, 84 * s + 40) + merlons(x - 230 * s, g - 83 * s, 460 * s, 15 * s, 11 * s, 13 * s) + rect(x + 14 * s, g - 356 * s, 28 * s, 60 * s)
    return walls, [(x + dx * s, g - h * s) for dx, h in ((-22, 220), (10, 220), (-6, 150), (-118, 122), (108, 104))]


def mist_keep(rng):
    """The hill with the keep, the path up to its gate."""
    hill = smooth([(x, 1330 - mound(x, CX, 270, 300, 370) + (rng.uniform(-6, 6) if abs(x - CX) > 330 else 0)) for x in range(300, 2301, 40)])
    walls, spots = keep(CX, 966, 1)
    d0, b0 = haze('a', 1080, 1330, 0.42)
    defs = d0 + vgrad('h', 950, 1330, [(0, '#30363c'), (1, '#1d2126')]) + spot('w', '#ffcf94', 0.5) + rgrad('fog', CX, 1290, 1000, [(0, FOG, 0.34), (1, FOG, 0)], sy=0.16)
    body = path(walls, STONE) + line(f'M{CX + 46},612 V566', STONE, 1, 3) + path(f'M{CX + 46},568 l44,10 l-44,13 Z', '#a83a3a')
    body += path(f'{hill} V{H} H300 Z', 'url(#h)') + path(gothic(CX - 20, 966, 40, 58, 0.5), '#12151a') + lights(spots, 'w', '#f6d6a6', 17, 7, 15)
    trees = ''.join(pine(rng, x, 1340 - mound(x, CX, 270, 300, 370), rng.uniform(56, 96)) for x in (720, 770, 826, 880, 930, 1630, 1690, 1740, 1800, 1850))
    return svg(body + path(trees, '#1a1e23') + f'<ellipse cx="{CX}" cy="1290" rx="1000" ry="160" fill="url(#fog)"/>', defs.replace(d0, ''))


def mist_near(rng):
    d = smooth([(x, 1250 + 40 * math.cos((x - CX) / 420 + math.pi) + rng.uniform(-6, 6)) for x in range(-60, W + 121, 110)])
    trees = ''.join(pine(rng, x, 1284 + 40 * math.cos((x - CX) / 420 + math.pi), 130 + 250 * k * rng.uniform(0.8, 1)) for x, k in edge_spots(rng, ((-30, 560, 11, 0), (2000, W + 30, 11, W))))
    return svg(path(trees, '#0e1114') + path(close_down(d), 'url(#n)'), vgrad('n', 1200, H, [(0, '#15181c'), (1, '#111316')]))


def mist_night_far(rng):
    defs = vgrad('b', 330, NH, [(0, '#20242a'), (1, '#14171a')]) + vgrad('h', 500, NH, [(0, '#191c21'), (1, '#121417')]) + spot('w', '#ffcf94', 0.24)
    back = poly(ridge(rng, 440, 70, 0.5, 6, -60, NW + 60))
    hill = smooth([(x, 620 - mound(x, TOWER_X, 140, 150, 86)) for x in range(-60, NW + 121, 30)])
    walls, spots = keep(TOWER_X, 540, 0.52)
    return nsvg(path(close_night(back), 'url(#b)') + path(walls, '#0d0f12') + path(close_night(hill), 'url(#h)') + line(hill, FOG, 0.05, 2) + lights(spots[:3], 'w', '#e8c79a', 11, 4, 8), defs)


def mist_trees(rng, ground):
    return ''.join(pine(rng, x, ground(x) + 10, 80 + 140 * t * rng.uniform(0.75, 1)) for x, t in edge_spots(rng, SIDES))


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
    'mist': {
        'page': '#111316',
        'hero': [mist_sky, mist_veils, mist_far, mist_mid, mist_keep, mist_near],
        'far': mist_night_far,
        'near': (mist_trees, '#15181c', '#1a1d21', '#0c0e10', FOG),
    },
}

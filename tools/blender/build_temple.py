"""
Builds the Kerala temple in Blender, bakes its lamp-light global illumination with Cycles,
and exports a GLB plus instance placements for the web app.

    pip install bpy==5.1.2 numpy pillow      (Python 3.13)
    python tools/blender/build_temple.py [--no-bake]

All coordinates below are written in web (three.js) space: +Y up, visitor approaches along -Z.
"""
import json
import math
import os
import random
import sys

import bpy
import bmesh  # only importable after bpy
import numpy as np
from mathutils import Matrix, Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from plants import banana_plant, coconut_palm  # noqa: E402

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
OUT = os.path.join(ROOT, "public", "models", "temple")
random.seed(11)
TAU = math.tau

UV_SCALE = {"laterite": 4.0, "granite": 4.0, "plaster": 5.0, "teak": 2.2, "terracotta": 2.0, "copper": 3.0}


def B(x, y, z):
    """Web space to Blender space."""
    return Vector((x, -z, y))


class Buf:
    """Accumulates faces (web space) for one output mesh."""

    def __init__(self):
        self.v, self.f, self.uv = [], [], []

    def face(self, pts, uv=None):
        self.uv.append(uv)
        n = len(self.v)
        self.v.extend(pts)
        self.f.append(list(range(n, n + len(pts))))

    def box(self, cx, cy, cz, w, h, d, ry=0.0, rz=0.0, rx=0.0):
        m = Matrix.Rotation(ry, 3, "Y") @ Matrix.Rotation(rz, 3, "Z") @ Matrix.Rotation(rx, 3, "X")
        c = [Vector((cx, cy, cz)) + m @ Vector((sx * w / 2, sy * h / 2, sz * d / 2))
             for sx in (-1, 1) for sy in (-1, 1) for sz in (-1, 1)]
        for idx in ((0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)):
            self.face([c[i] for i in idx])

    def lathe(self, cx, cy, cz, profile, seg=16, start=0.0):
        """profile: [(radius, height), ...] from bottom to top."""
        rings = [[Vector((cx + r * math.cos(start + i / seg * TAU), cy + y, cz - r * math.sin(start + i / seg * TAU)))
                  for i in range(seg)] for r, y in profile]
        for a, b in zip(rings, rings[1:]):
            for i in range(seg):
                j = (i + 1) % seg
                self.face([a[i], a[j], b[j], b[i]])

    def beam(self, p, q, w, h):
        p, q = Vector(p), Vector(q)
        d = q - p
        yaw = math.atan2(d.x, d.z)
        pitch = -math.atan2(d.y, math.hypot(d.x, d.z))
        mid = (p + q) / 2
        self.box(mid.x, mid.y, mid.z, w, h, d.length, ry=yaw, rx=pitch)


groups: dict[str, dict[str, Buf]] = {}


def g(group, material):
    return groups.setdefault(group, {}).setdefault(material, Buf())


instances: dict[str, list] = {"tile": [], "lamp": [], "palm0": [], "palm1": [], "palm2": [], "palmfar": [], "banana": [], "flame": [], "bigflame": []}


def place(name, pos, m=None, s=1.0):
    """Stores a column-major 4x4 matrix for a three.js InstancedMesh."""
    rot = (m or Matrix.Identity(3)).to_4x4()
    mat = Matrix.Translation(Vector(pos)) @ rot @ Matrix.Scale(s, 4)
    instances[name].append([round(mat[r][c], 4) for c in range(4) for r in range(4)])


def flame(pos, size, big=False):
    place("bigflame" if big else "flame", pos, s=size)


# ------------------------------------------------------------------ roofs
def roof_slope(group, eave_a, eave_b, top_a, top_b, tiles=True):
    """One trapezoidal roof face: timber deck, rows of clay tiles and rafter ends."""
    ea, eb, ta, tb = map(Vector, (eave_a, eave_b, top_a, top_b))
    along = eb - ea
    up = (ta + tb) / 2 - (ea + eb) / 2
    normal = along.cross(up).normalized()
    if normal.y < 0:
        normal = -normal
    g(group, "teak_d").face([ea, eb, tb, ta])
    if not tiles:
        return
    slope_len = up.length
    rows = max(2, int(slope_len / 0.42))
    xdir = along.normalized()
    ydir = up.normalized()
    if xdir.cross(ydir).dot(normal) < 0:
        xdir = -xdir
    basis = Matrix((xdir, ydir, normal)).transposed()  # tile x = along eave, y = up slope, z = out
    for r in range(rows):
        t = (r + 0.35) / rows
        a, b = ea.lerp(ta, t), eb.lerp(tb, t)
        length = (b - a).length
        n = max(1, int(length / 0.4))
        for i in range(n):
            p = a.lerp(b, (i + 0.5) / n) + normal * (0.05 + random.random() * 0.012)
            place("tile", p, basis @ Matrix.Rotation(random.uniform(-0.03, 0.03), 3, "Z"), 1.0)
    # rafter ends peeping out under the eave
    n = int(along.length / 0.9)
    for i in range(n + 1):
        p = ea.lerp(eb, (i + 0.5) / (n + 1))
        q = p + ydir * min(1.3, slope_len * 0.6)
        g(group, "teak_d").beam(p - normal * 0.1, q - normal * 0.1, 0.14, 0.18)
    g(group, "teak_d").beam(ea - normal * 0.05, eb - normal * 0.05, 0.12, 0.22)


def hip_roof(group, cx, cz, hw, hd, y0, hw2, hd2, y1, finials=True):
    lo = [(cx - hw, y0, cz + hd), (cx + hw, y0, cz + hd), (cx + hw, y0, cz - hd), (cx - hw, y0, cz - hd)]
    hi = [(cx - hw2, y1, cz + hd2), (cx + hw2, y1, cz + hd2), (cx + hw2, y1, cz - hd2), (cx - hw2, y1, cz - hd2)]
    for i in range(4):
        j = (i + 1) % 4
        roof_slope(group, lo[i], lo[j], hi[i], hi[j])
        g(group, "terracotta").beam(lo[i], hi[i], 0.26, 0.18)  # hip ridge
    for i in range(4):
        j = (i + 1) % 4
        if Vector(hi[i]) != Vector(hi[j]):
            g(group, "terracotta").beam(hi[i], hi[j], 0.3, 0.24)
    if finials and hw2 > 0.5:
        for k in range(5):
            x = cx - hw2 + k * hw2 / 2
            thazhikakudam(group, x, y1 + 0.1, cz, 0.45)


def thazhikakudam(group, x, y, z, s):
    """The stacked-pot finial that crowns Kerala temple roofs."""
    prof = [(0, 0), (.42, 0), (.5, .1), (.2, .22), (.55, .45), (.6, .65), (.2, .85), (.36, 1.0), (.34, 1.14),
            (.12, 1.28), (.2, 1.42), (.05, 1.6), (.09, 1.72), (0, 2.05)]
    g(group, "gold").lathe(x, y, z, [(r * s, h * s) for r, h in prof], 16)


def gable(group, x, y, z, half, height, face):
    """Mukhappu: the carved triangular gable."""
    a, b, c = Vector((x - half, y, z)), Vector((x + half, y, z)), Vector((x, y + height, z))
    g(group, "teak_d").face([a, b, c])
    for k in range(1, 12):
        t = k / 12
        p = a.lerp(b, t)
        g(group, "teak_light").beam((x, y + 0.25, z + 0.06 * face), (p.x * 0.96 + x * 0.04, y + 0.12 if k not in (0, 12) else y, z + 0.06 * face), 0.06, 0.06)
    for p, q in ((a, c), (b, c)):
        g(group, "teak_light").beam(p + Vector((0, 0.05, 0.12 * face)), q + Vector((0, 0.18, 0.12 * face)), 0.22, 0.34)
    g(group, "teak_light").beam(a + Vector((0, 0, 0.12 * face)), b + Vector((0, 0, 0.12 * face)), 0.2, 0.22)
    g(group, "gold").lathe(x, y + height * 0.3, z + 0.1 * face, [(0, 0), (.3, .12), (.34, .3), (.2, .48), (0, .55)], 14)
    thazhikakudam(group, x, y + height + 0.1, z, 0.55)


def lattice(group, x0, x1, y0, y1, z, step=0.22):
    n = int((x1 - x0) / step)
    for i in range(n + 1):
        g(group, "teak_d").box(x0 + i * (x1 - x0) / n, (y0 + y1) / 2, z, 0.06, y1 - y0, 0.07)
    m = max(1, int((y1 - y0) / step))
    for i in range(m + 1):
        g(group, "teak_d").box((x0 + x1) / 2, y0 + i * (y1 - y0) / m, z, x1 - x0, 0.05, 0.08)


def pillar(group, x, y, z, h, r=0.28, stone=False):
    mat = "granite" if stone else "teak"
    g(group, "granite").box(x, y + 0.2, z, r * 3.2, 0.4, r * 3.2)
    g(group, mat).box(x, y + 0.4 + h * 0.17, z, r * 2, h * 0.34, r * 2)
    g(group, mat).lathe(x, y + 0.4 + h * 0.34, z, [(r * 1.15, 0), (r * 0.85, .12), (r * 0.82, h * 0.36), (r * 1.1, h * 0.38), (r * 0.8, h * 0.42), (r * 1.0, h * 0.5)], 8, TAU / 16)
    g(group, mat).box(x, y + 0.4 + h * 0.9, z, r * 2, h * 0.08, r * 2)
    g(group, "brass").lathe(x, y + 0.4 + h * 0.33, z, [(r * 1.2, 0), (r * 1.2, .09)], 16)
    for dx, dz in ((1, 0), (-1, 0), (0, 1), (0, -1)):  # carved brackets
        for k in range(3):
            g(group, "teak_d").box(x + dx * (r + 0.12 + k * 0.14), y + 0.4 + h * 0.88 + k * 0.1, z + dz * (r + 0.12 + k * 0.14),
                                   0.3 if dx else 0.14, 0.12, 0.3 if dz else 0.14)


def plinth(group, cx, cz, w, d, h):
    """Adhishthana: layered granite base mouldings."""
    layers = [(0.6, 0.28), (0.34, 0.2), (0.12, 0.3), (0.36, 0.12), (0.22, 0.1)]
    total = sum(t for _, t in layers)
    y = 0.0
    for extra, t in layers:
        hh = t / total * h
        g(group, "granite").box(cx, y + hh / 2, cz, w + extra, hh, d + extra)
        y += hh


# ------------------------------------------------------------------ gopuram and compound wall
def gopuram():
    G = "gate"
    for s in (-1, 1):
        plinth(G, s * 6.1, 0, 6.2, 4.0, 1.2)
        g(G, "laterite").box(s * 6.1, 4.1, 0, 5.9, 5.8, 3.6)
        g(G, "plaster").box(s * 6.1, 6.55, 0, 6.05, 0.9, 3.75)
        for x in (3.45, 5.2, 7.0, 8.8):
            g(G, "teak").box(s * x, 4.1, 1.86, 0.26, 5.8, 0.18)
            g(G, "brass").box(s * x, 6.85, 1.9, 0.42, 0.18, 0.2)
        # lattice window with lamp glow behind
        g(G, "warm").face([Vector((s * 6.1 - 0.75, 2.4, 1.82)), Vector((s * 6.1 + 0.75, 2.4, 1.82)), Vector((s * 6.1 + 0.75, 4.7, 1.82)), Vector((s * 6.1 - 0.75, 4.7, 1.82))])
        lattice(G, s * 6.1 - 0.75, s * 6.1 + 0.75, 2.4, 4.7, 1.9, 0.2)
        for y in (2.25, 4.85):
            g(G, "teak").box(s * 6.1, y, 1.92, 1.9, 0.22, 0.3)
        for x in (-0.95, 0.95):
            g(G, "teak").box(s * 6.1 + x, 3.55, 1.92, 0.22, 2.8, 0.3)
    # doorway lintel and carved frame
    g(G, "laterite").box(0, 6.9, 0, 6.4, 0.7, 3.6)
    for k, (dx, mat) in enumerate(((2.72, "teak"), (2.97, "brass"), (3.14, "teak"))):
        w = 0.24 if mat == "teak" else 0.08
        for s in (-1, 1):
            g(G, mat).box(s * dx, (6.55 + k * 0.2) / 2, 1.86 + k * 0.03, w, 6.55 + k * 0.2, 0.3)
        g(G, mat).box(0, 6.55 + k * 0.2, 1.86 + k * 0.03, dx * 2 + w, w, 0.3)
    g(G, "granite").box(0, 0.06, 1.3, 5.6, 0.12, 1.4)
    for i in range(17):
        x = -2.9 + i * 0.3625
        g(G, "brass").lathe(x, 6.92, 2.1, [(0, 0), (.09, .06), (.05, .2), (0, .24)], 8)
    g(G, "plaster").box(0, 7.6, 0, 18.4, 0.7, 4.0)
    hip_roof(G, 0, 0, 11.2, 4.2, 7.55, 7.6, 1.9, 9.3, finials=False)
    # upper storey: timber gallery
    g(G, "teak").box(0, 9.35, 0, 15.0, 0.4, 3.9)
    g(G, "warm").face([Vector((-7, 9.55, 1.45)), Vector((7, 9.55, 1.45)), Vector((7, 11.6, 1.45)), Vector((-7, 11.6, 1.45))])
    g(G, "teak").box(0, 10.6, -0.4, 14.2, 2.3, 2.6)
    lattice(G, -7.0, 7.0, 9.55, 11.6, 1.7, 0.26)
    for i in range(9):
        x = -7.2 + i * 1.8
        g(G, "teak").box(x, 10.6, 1.86, 0.24, 2.2, 0.24)
        g(G, "brass").box(x, 11.6, 1.9, 0.4, 0.16, 0.3)
    g(G, "teak").box(0, 11.85, 0, 15.0, 0.4, 4.0)
    hip_roof(G, 0, 0, 9.4, 3.9, 11.95, 5.4, 0.02, 15.4)
    gable(G, 0, 12.55, 3.25, 2.7, 2.5, 1)
    gable(G, 0, 8.05, 4.0, 1.9, 1.5, 1)
    # hanging lamps under the lower eave
    for x in (-8, -5, -3.6, 3.6, 5, 8):
        g(G, "brass_d").box(x, 6.9, 3.2, 0.025, 1.1, 0.025)
        g(G, "brass").lathe(x, 6.2, 3.2, [(0, 0), (.2, .04), (.26, .16), (.08, .14), (.03, .3)], 12)
        flame((x, 6.34, 3.42), 0.3)
    # compound wall (mathilakam) with tiled coping
    for s in (-1, 1):
        g(G, "laterite").box(s * 22.0, 2.0, 0, 25.6, 4.0, 1.1)
        g(G, "granite").box(s * 22.0, 0.25, 0, 25.8, 0.5, 1.5)
        hip_roof(G, s * 22.0, 0, 13.0, 1.25, 3.95, 12.8, 0.02, 4.85, finials=False)


def doors():
    """Two leaves whose origins are their hinges."""
    out = []
    for name, side in (("DoorLeft", -1), ("DoorRight", 1)):
        leaf, metal = Buf(), Buf()
        d = -side
        w, h = 2.58, 6.4
        leaf.box(d * w / 2, h / 2 + 0.05, 0.1, w, h, 0.18)
        for row in range(5):
            y = 0.25 + row * 1.25
            leaf.box(d * w / 2, y + 0.55, 0.22, w - 0.5, 0.9, 0.07)
            leaf.box(d * w / 2, y + 0.55, 0.27, w - 0.9, 0.6, 0.06)
            metal.lathe(d * w / 2, y + 0.45, 0.3, [(0, 0), (.16, .02), (.2, .1), (.1, .18), (0, .2)], 12)
        for row in range(6):
            y = 0.2 + row * 1.25
            for i in range(9):
                metal.lathe(d * (0.2 + i * 0.272), y - 0.02, 0.21, [(0, -.06), (.06, -.02), (.05, .04), (0, .07)], 8)
            metal.box(d * w / 2, y, 0.2, w - 0.1, 0.035, 0.04)
        for k in range(20):
            a = k / 20 * TAU
            metal.box(d * (w - 0.35) + math.cos(a) * 0.22, 3.3 + math.sin(a) * 0.22, 0.38, 0.09, 0.05, 0.05, rz=a + math.pi / 2)
        out.append((name, side, leaf, metal))
    return out


# ------------------------------------------------------------------ courtyard: chuttambalam and vilakkumadam
def lamp(x, y, z, yaw):
    place("lamp", (x, y, z), Matrix.Rotation(yaw, 3, "Y"))
    d = Matrix.Rotation(yaw, 3, "Y") @ Vector((0, 0.06, 0.13))
    flame((x + d.x, y + d.y, z + d.z), 0.17)


def chuttambalam():
    G = "court"
    for s in (-1, 1):
        X = s * 14.0
        length, mid = 72.0, -40.0
        plinth(G, X, mid, 2.8, length, 0.8)
        g(G, "plaster").box(X + s * 0.5, 2.55, mid, 1.0, 3.5, length)
        g(G, "laterite").box(X + s * 1.15, 2.55, mid, 0.3, 3.5, length)
        roof_slope(G, (s * 11.4, 4.2, -4.0), (s * 11.4, 4.2, -76.0), (s * 14.6, 6.6, -4.0), (s * 14.6, 6.6, -76.0))
        roof_slope(G, (s * 17.0, 4.6, -4.0), (s * 17.0, 4.6, -76.0), (s * 14.6, 6.6, -4.0), (s * 14.6, 6.6, -76.0))
        g(G, "terracotta").box(s * 14.6, 6.66, mid, 0.4, 0.3, length)
        for k in range(0, 25):
            z = -4 - k * 3.0
            pillar(G, s * 11.85, 0.8, z, 2.75, 0.16)
        g(G, "teak").box(s * 11.85, 4.1, mid, 0.34, 0.26, length)
        # vilakkumadam: timber rails carrying rows of brass lamps along the wall
        face = X
        for row in range(6):
            y = 1.15 + row * 0.46
            g(G, "teak_d").box(face - s * 0.06, y - 0.09, mid, 0.14, 0.07, length - 0.4)
            z = -4.4
            while z > -75.6:
                lamp(face - s * 0.14, y, z, -s * math.pi / 2)
                z -= 0.36
        for k in range(0, 61):
            g(G, "teak_d").box(face - s * 0.04, 2.35, -4.2 - k * 1.2, 0.09, 2.9, 0.09)
        for z in (-4.0, -76.0):
            thazhikakudam(G, s * 14.6, 6.7, z, 0.5)
    # rear wall of the nalambalam behind the sanctum
    g(G, "laterite").box(0, 2.6, -79.0, 34.0, 5.2, 1.0)
    roof_slope(G, (-17, 4.8, -76.6), (17, 4.8, -76.6), (-17, 7.2, -79.2), (17, 7.2, -79.2))
    for row in range(6):
        y = 1.15 + row * 0.46
        g(G, "teak_d").box(0, y - 0.09, -78.45, 30, 0.07, 0.14)
        for i in range(80):
            x = -15 + i * 0.38
            if abs(x) > 5.5:
                lamp(x, y, -78.35, 0.0)


# ------------------------------------------------------------------ flagstaff and lamp towers
def dhvajasthambham():
    G, z = "court", -14.0
    for r, y, h in ((1.55, 0, 0.3), (1.3, 0.3, 0.25), (0.95, 0.55, 0.5), (1.15, 1.05, 0.15)):
        g(G, "granite").lathe(0, y, z, [(0, 0), (r, 0), (r, h), (0, h)], 8, TAU / 16)
    g(G, "gold").lathe(0, 1.2, z, [(.85, 0), (.95, .12), (.55, .35), (.7, .55), (.42, .7), (.34, .9)], 24)
    y = 2.1
    while y < 12.0:
        r = 0.34 - (y - 2.1) * 0.012
        g(G, "gold").lathe(0, y, z, [(r, 0), (r - .02, .48), (r + .09, .52), (r + .11, .6), (r + .02, .66)], 20)
        y += 0.66
    g(G, "gold").lathe(0, y, z, [(.25, 0), (.6, .2), (.68, .34), (.2, .42), (.18, .7), (.42, .8), (.45, .88), (.1, .95)], 24)
    for i in range(8):  # little bells beneath the capital
        a = i / 8 * TAU
        g(G, "gold").lathe(math.cos(a) * 0.58, y - 0.14, z + math.sin(a) * 0.58, [(.09, 0), (.06, .12), (.02, .17), (0, .3)], 8)
    thazhikakudam(G, 0, y + 0.9, z, 0.5)
    # balikkallu: the great offering stone before the flagstaff
    g(G, "granite").lathe(0, 0, z + 3.0, [(0, 0), (.9, 0), (.95, .2), (.55, .38), (.45, .75), (.8, 1.0), (.85, 1.12), (.4, 1.2), (.3, 1.42), (0, 1.5)], 16)


def deepasthambham(group, x, z, height, tiers):
    g(group, "granite").lathe(x, 0, z, [(0, 0), (1.15, 0), (1.15, .25), (.85, .3), (.85, .55), (0, .55)], 8, TAU / 16)
    g(group, "brass").lathe(x, 0.55, z, [(.62, 0), (.7, .12), (.3, .3), (.16, .5), (.14, height - 1), (.1, height)], 16)
    for k in range(tiers):
        t = k / max(1, tiers - 1)
        y = 1.35 + t * (height - 1.9)
        r = 0.95 - t * 0.55
        g(group, "brass").lathe(x, y, z, [(.14, -.16), (r * 0.55, -.06), (r, .03), (r + .04, .09), (r - .08, .07), (.14, .02)], 28)
        n = int(r * 18)
        for i in range(n):
            a = i / n * TAU
            flame((x + math.cos(a) * r, y + 0.09, z + math.sin(a) * r), 0.24)
    thazhikakudam(group, x, height + 0.45, z, 0.4)


def forecourt_lamps():
    for s in (-1, 1):
        deepasthambham("gate", s * 6.6, 10.5, 6.6, 8)
        for z in (20, 29, 38, 47, 56, 65):  # granite lamp pillars along the path
            x = s * 5.35
            g("gate", "granite").lathe(x, 0, z, [(0, 0), (.45, 0), (.45, .2), (.24, .3), (.18, 1.3), (.3, 1.42), (.18, 1.5), (.46, 1.66), (.5, 1.76), (.1, 1.74), (0, 1.8)], 8, TAU / 16)
            flame((x, 1.76, z), 0.62, big=True)


# ------------------------------------------------------------------ kalyana mandapam and sreekovil
def mandapam():
    G, Z = "shrine", -52.0
    for w, top in ((13.6, 0.3), (12.4, 0.6), (11.2, 0.92)):
        g(G, "granite").box(0, top - 0.15, Z, w, 0.3, w)
    for sx in (-1, 1):
        for sz in (-1, 1):
            pillar(G, sx * 4.3, 0.92, Z + sz * 4.3, 5.0, 0.3)
    for s in (-1, 1):
        g(G, "teak").box(0, 6.5, Z + s * 4.3, 9.6, 0.42, 0.5)
        g(G, "teak").box(s * 4.3, 6.5, Z, 0.5, 0.42, 9.6)
        g(G, "brass").box(0, 6.74, Z + s * 4.56, 9.7, 0.07, 0.05)
        for i in range(21):
            x = -4.2 + i * 0.42
            g(G, "brass").lathe(x, 6.02, Z + s * 4.5, [(.08, 0), (.05, .12), (0, .27)], 8)
    hip_roof(G, 0, Z, 5.9, 5.9, 6.65, 0.5, 0.5, 10.2, finials=False)
    g(G, "copper").lathe(0, 10.05, Z, [(.95, 0), (.6, .4), (.3, .6)], 16)
    thazhikakudam(G, 0, 10.55, Z, 0.85)


def sreekovil():
    G, Z = "shrine", -68.0
    g(G, "granite").lathe(0, 0, Z, [(0, 0), (5.2, 0), (5.2, .35), (4.9, .45), (4.9, .75), (5.05, .95), (4.6, 1.05), (4.6, 1.4), (0, 1.4)], 48)
    for i in range(6):
        g(G, "granite").box(0, 1.3 - i * 0.22, Z + 4.7 + i * 0.36, 2.2, 0.22, 0.4)
    g(G, "plaster").lathe(0, 1.4, Z, [(3.7, 0), (3.7, 3.7)], 48)
    for i in range(20):
        a = i / 20 * TAU + TAU / 40
        x, z = math.sin(a) * 3.78, Z + math.cos(a) * 3.78
        g(G, "teak").box(x, 3.25, z, 0.22, 3.7, 0.18, ry=a)
        g(G, "brass").box(x, 5.05, z, 0.42, 0.16, 0.26, ry=a)
    # door to the sanctum, lit from within
    g(G, "warm").face([Vector((-0.8, 1.45, Z + 3.82)), Vector((0.8, 1.45, Z + 3.82)), Vector((0.8, 4.1, Z + 3.82)), Vector((-0.8, 4.1, Z + 3.82))])
    for x in (-0.95, 0.95):
        g(G, "brass").box(x, 2.85, Z + 3.88, 0.24, 2.9, 0.2)
    g(G, "brass").box(0, 4.3, Z + 3.88, 2.2, 0.26, 0.22)
    cone(G, 0, Z, 6.0, 4.9, 2.7, 7.7, 40)
    g(G, "plaster").lathe(0, 7.5, Z, [(2.6, 0), (2.6, 1.6)], 40)
    for i in range(16):
        a = i / 16 * TAU
        g(G, "teak").box(math.sin(a) * 2.65, 8.3, Z + math.cos(a) * 2.65, 0.16, 1.6, 0.14, ry=a)
    cone(G, 0, Z, 4.0, 8.9, 0.35, 12.4, 36)
    thazhikakudam(G, 0, 12.3, Z, 1.25)


def cone(group, cx, cz, r0, y0, r1, y1, seg):
    """Conical copper-sheet roof with standing ribs."""
    g(group, "copper").lathe(cx, y0, cz, [(r0, 0), (r0 * 0.985, 0.12), ((r0 + r1) / 2 * 0.95, (y1 - y0) * 0.47), (r1, y1 - y0)], seg * 2)
    g(group, "teak_d").lathe(cx, y0, cz, [(r1, (y1 - y0) * 0.6), (r0 - 0.05, -0.04)], seg * 2)
    for i in range(seg):
        a = i / seg * TAU
        g(group, "copper").beam((cx + math.cos(a) * r0, y0 + 0.02, cz + math.sin(a) * r0),
                                (cx + math.cos(a) * ((r0 + r1) / 2 * 0.95), y0 + (y1 - y0) * 0.47 + 0.03, cz + math.sin(a) * ((r0 + r1) / 2 * 0.95)), 0.07, 0.07)
    g(group, "brass").lathe(cx, y0 - 0.06, cz, [(r0 + 0.02, 0), (r0 + 0.02, 0.12)], seg * 2)


# ------------------------------------------------------------------ grounds and temple pond
def slab(group, mat, x0, x1, z0, z1, top, t=0.4):
    g(group, mat).box((x0 + x1) / 2, top - t / 2, (z0 + z1) / 2, x1 - x0, t, z1 - z0)


POND = (-28.0, -9.6, 13.0, 52.0)  # x0, x1, z0, z1


def grounds():
    G = "ground"
    slab(G, "granite", -26, 26, -80, 9, -0.02)
    slab(G, "granite", -6, 6, 9, 80, -0.08)
    x0, x1, z0, z1 = POND
    slab(G, "earth", -48, x0, 9, 80, -0.14)
    slab(G, "earth", x1, -6, 9, 80, -0.14)
    slab(G, "earth", x0, x1, 9, z0, -0.14)
    slab(G, "earth", x0, x1, z1, 80, -0.14)
    slab(G, "earth", 6, 48, 9, 80, -0.14)
    # kulam: granite steps descending on all four sides
    for i in range(6):
        inset, y = i * 0.55, -0.1 - i * 0.3
        a, b, c, d = x0 + inset, x1 - inset, z0 + inset, z1 - inset
        slab(G, "granite", a, b, c, c + 0.55, y, 0.3)
        slab(G, "granite", a, b, d - 0.55, d, y, 0.3)
        slab(G, "granite", a, a + 0.55, c + 0.55, d - 0.55, y, 0.3)
        slab(G, "granite", b - 0.55, b, c + 0.55, d - 0.55, y, 0.3)
    slab(G, "earth", x0, x1, z0, z1, -2.0)
    for x in (x0 - 0.35, x1 + 0.35):
        g(G, "laterite").box(x, 0.2, (z0 + z1) / 2, 0.6, 0.7, z1 - z0 + 1.3)
        g(G, "granite").box(x, 0.6, (z0 + z1) / 2, 0.85, 0.14, z1 - z0 + 1.5)
    for s in (-1, 1):  # path kerbs
        g(G, "granite").box(s * 6.1, -0.02, 44.5, 0.3, 0.22, 71)


def palms():
    for _ in range(70):
        side = random.choice((-1, 1))
        for _try in range(20):
            x = side * random.uniform(11, 44)
            z = random.uniform(-6, 72) if abs(x) > 27 else random.uniform(8, 72)
            if not (POND[0] - 2 < x < POND[1] + 2 and POND[2] - 2 < z < POND[3] + 2):
                break
        else:
            continue
        kind = "palmfar" if abs(x) > 33 else f"palm{random.randrange(3)}"
        place(kind, (x, -0.15, z), Matrix.Rotation(random.uniform(0, TAU), 3, "Y"), random.uniform(0.75, 1.15))
    for _ in range(50):  # grove behind the temple walls
        side = random.choice((-1, 1))
        place("palmfar", (side * random.uniform(19, 46), -0.2, random.uniform(-90, -3)), Matrix.Rotation(random.uniform(0, TAU), 3, "Y"), random.uniform(0.8, 1.25))


def banana_places():
    """One at each corner of the mandapam, fruit turned towards the approach."""
    for x in (-5.65, 5.65):
        for z in (-57.65, -46.35):
            place("banana", (x, 0.58, z), Matrix.Rotation(0.3 if x > 0 else -0.3, 3, "Y"), 1.0 if z > -52 else 0.92)


# ------------------------------------------------------------------ prototypes for instancing
def proto_tile():
    """A curved clay pan tile; local x across, y up-slope, z out."""
    b = Buf()
    W, L = 0.43, 0.6
    def P(u, v, lift=0.0):
        x = (u - 0.5) * W
        z = math.sin(u * math.pi) * 0.075 + (1 - v) * 0.055 + lift
        return Vector((x, (v - 0.5) * L, z))
    n = 5
    for i in range(n):
        u0, u1 = i / n, (i + 1) / n
        b.face([P(u0, 0), P(u1, 0), P(u1, 1), P(u0, 1)])
        b.face([P(u0, 0, -0.035), P(u1, 0, -0.035), P(u1, 0), P(u0, 0)])  # thick lower lip
    return {"terracotta": b}


def proto_lamp():
    b = Buf()
    b.lathe(0, -0.045, 0.1, [(0, 0), (.045, .005), (.1, .045), (.085, .05), (0, .035)], 8)
    b.box(0, -0.02, 0.02, 0.03, 0.025, 0.12)
    b.box(0, 0.03, -0.03, 0.07, 0.14, 0.012)
    return {"brass": b}


# ------------------------------------------------------------------ Blender objects
def make_object(name, buf, uv_scale, location=None, smooth=False):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata([B(*v) for v in buf.v], [], buf.f)
    mesh.update()
    uv = mesh.uv_layers.new(name="UVMap")
    for poly in mesh.polygons:
        n = poly.normal
        axis = max(range(3), key=lambda i: abs(n[i]))
        custom = buf.uv[poly.index]
        for corner, li in enumerate(poly.loop_indices):
            if custom:
                uv.data[li].uv = (custom[corner][0], 1 - custom[corner][1])  # glTF flips v back
                continue
            co = mesh.vertices[mesh.loops[li].vertex_index].co
            u, v = (co.y, co.z) if axis == 0 else (co.x, co.z) if axis == 1 else (co.x, co.y)
            uv.data[li].uv = (u / uv_scale, v / uv_scale)
        poly.use_smooth = smooth
    obj = bpy.data.objects.new(name, mesh)
    if location:
        obj.location = B(*location)
    bpy.context.collection.objects.link(obj)
    return obj


def smooth_shared(obj, sharp=math.radians(50)):
    """Joins coincident vertices for smooth shading without touching face winding (thin leaves)."""
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=0.0005)
    bm.to_mesh(obj.data)
    bm.free()
    for poly in obj.data.polygons:
        poly.use_smooth = True
    obj.data.set_sharp_from_angle(angle=sharp)


def weld(obj, sharp=math.radians(40)):
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.select_all(action="DESELECT")
    obj.select_set(True)
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.mesh.remove_doubles(threshold=0.001)
    bpy.ops.mesh.normals_make_consistent(inside=False)
    bpy.ops.object.mode_set(mode="OBJECT")
    obj.data.shade_auto_smooth() if hasattr(obj.data, "shade_auto_smooth") else None
    for poly in obj.data.polygons:
        poly.use_smooth = True
    obj.data.set_sharp_from_angle(angle=sharp)


def mat(name, colour=(0.5, 0.5, 0.5)):
    m = bpy.data.materials.get(name)
    if not m:
        m = bpy.data.materials.new(name)
        m.use_nodes = True
        bsdf = m.node_tree.nodes["Principled BSDF"]
        bsdf.inputs["Base Color"].default_value = (*colour, 1)
        bsdf.inputs["Roughness"].default_value = 0.8
    return m


ALBEDO = {"laterite": (.25, .08, .04), "granite": (.2, .18, .16), "plaster": (.7, .65, .52), "teak": (.13, .055, .025),
          "teak_light": (.25, .12, .05), "terracotta": (.3, .1, .05), "copper": (.35, .2, .12), "gold": (.8, .55, .2),
          "brass": (.6, .42, .15), "earth": (.07, .05, .025), "warm": (.8, .4, .1)}


def bake(group, objs, size, samples):
    """Path-traced lamp light (direct and bounced) into a second UV set."""
    for o in objs:
        o.data.uv_layers.new(name="Light")
        o.data.uv_layers.active = o.data.uv_layers["Light"]
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.smart_project(angle_limit=math.radians(66), island_margin=0.0015)
    bpy.ops.uv.pack_islands(margin=0.0015)
    bpy.ops.object.mode_set(mode="OBJECT")
    img = bpy.data.images.new(f"light_{group}", size, size, float_buffer=True)
    for o in objs:
        m = o.data.materials[0].copy()
        o.data.materials[0] = m
        node = m.node_tree.nodes.new("ShaderNodeTexImage")
        node.image = img
        m.node_tree.nodes.active = node
    target = os.path.join(OUT, f"light_{group}.jpg")
    # --resume keeps lightmaps written since the models were last edited (the UVs above are still needed)
    edited = max(os.path.getmtime(os.path.join(os.path.dirname(__file__), f)) for f in ("plants.py",))
    if "--resume" in sys.argv and os.path.exists(target) and os.path.getmtime(target) > edited:
        print(f"kept {group}", flush=True)
        return
    bpy.context.scene.cycles.samples = samples
    bpy.ops.object.bake(type="DIFFUSE", pass_filter={"DIRECT", "INDIRECT"}, margin=6, use_clear=True)
    px = np.empty(size * size * 4, dtype=np.float32)
    img.pixels.foreach_get(px)
    rgb = px.reshape(size, size, 4)[::-1, :, :3]
    # soften path-tracing noise, then store value / 4 with a gamma curve to keep the dim tones
    for _ in range(2):
        rgb = (rgb * 2 + np.roll(rgb, 1, 0) + np.roll(rgb, -1, 0) + np.roll(rgb, 1, 1) + np.roll(rgb, -1, 1)) / 6
    enc = np.clip(rgb / 4.0, 0, 1) ** (1 / 2.2)
    from PIL import Image
    Image.fromarray((enc * 255).astype(np.uint8)).save(os.path.join(OUT, f"light_{group}.jpg"), quality=88)
    print(f"baked {group}: mean {float(rgb.mean()):.3f}", flush=True)


def emitter(x0, x1, y0, y1, z0, z1, strength, colour=(1.0, 0.45, 0.13)):
    b = Buf()
    b.box((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, x1 - x0, y1 - y0, z1 - z0)
    o = make_object("emitter", b, 1)
    m = bpy.data.materials.new("emit")
    m.use_nodes = True
    nt = m.node_tree
    em = nt.nodes.new("ShaderNodeEmission")
    em.inputs["Color"].default_value = (*colour, 1)
    em.inputs["Strength"].default_value = strength
    nt.links.new(em.outputs[0], nt.nodes["Material Output"].inputs[0])
    o.data.materials.append(m)
    o.visible_camera = False
    return o


def lamp_emitters():
    """Stand-ins for thousands of wick flames, so Cycles can light the temple with them."""
    out = []
    for s in (-1, 1):
        for row in range(6):
            y = 1.2 + row * 0.46
            out.append(emitter(s * 13.72 - 0.02, s * 13.72 + 0.02, y, y + 0.07, -75.6, -4.4, 9))
        out.append(emitter(s * 6.6 - 0.25, s * 6.6 + 0.25, 1.6, 6.0, 10.25, 10.75, 14))
        for z in (20, 29, 38, 47, 56, 65):
            out.append(emitter(s * 5.35 - 0.12, s * 5.35 + 0.12, 1.85, 2.2, z - 0.12, z + 0.12, 60))
        out.append(emitter(s * 6.1 - 0.7, s * 6.1 + 0.7, 2.4, 4.7, 1.93, 1.96, 3))
    out.append(emitter(-0.25, 0.25, 2.2, 3.0, -50.85, -50.35, 45))  # the great nilavilakku
    out.append(emitter(-0.7, 0.7, 1.6, 4.0, -64.1, -64.05, 7))  # sanctum door
    out.append(emitter(-2, 2, 1.0, 5.0, -3.0, -2.9, 6))  # inside the gateway
    return out


def main():
    os.makedirs(OUT, exist_ok=True)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    world = bpy.data.worlds.new("w")
    world.use_nodes = True
    world.node_tree.nodes["Background"].inputs["Strength"].default_value = 0.0
    scene.world = world

    for build in (gopuram, chuttambalam, dhvajasthambham, forecourt_lamps, mandapam, sreekovil, grounds, palms, banana_places):
        build()

    baked: dict[str, list] = {}
    for group, mats in groups.items():
        for material, buf in mats.items():
            detail = material.endswith("_d")
            base = material[:-2] if detail else material
            obj = make_object(f"{group}__{material}", buf, UV_SCALE.get(base.split("_")[0], 2.0))
            weld(obj)
            obj.data.materials.append(mat(base, ALBEDO[base]))
            # thin or glowing pieces would waste lightmap space
            if not detail and base not in ("warm", "gold", "brass", "copper"):
                baked.setdefault(group, []).append(obj)

    for name, side, leaf, metal in doors():
        hinge = (side * 2.58, 0.0, 1.98)
        door = make_object(name, leaf, 2.2, hinge)
        door.data.materials.append(mat("teak", ALBEDO["teak"]))
        studs = make_object(f"{name}_brass", metal, 2.0)
        studs.data.materials.append(mat("brass", ALBEDO["brass"]))
        studs.parent = door

    if "--no-bake" not in sys.argv:
        emitters = lamp_emitters()
        for group, objs in baked.items():
            size = 2048 if group in ("court", "ground") else 1024
            bake(group, objs, size, 96)
        for e in emitters:
            bpy.data.objects.remove(e, do_unlink=True)

    protos = [("tile", proto_tile()), ("lamp", proto_lamp()), ("banana", banana_plant(Buf))]
    protos += [(f"palm{i}", coconut_palm(Buf, i + 1)) for i in range(3)]
    protos.append(("palmfar", coconut_palm(Buf, 9, far=True)))
    for proto, parts in protos:
        for material, buf in parts.items():
            obj = make_object(f"proto_{proto}__{material}", buf, 0.5 if proto == "tile" else 1.0, smooth=proto in ("tile", "lamp"))
            if proto not in ("tile", "lamp"):
                smooth_shared(obj)
            obj.data.materials.append(mat(material, ALBEDO.get(material, (0.2, 0.25, 0.1))))

    bpy.ops.export_scene.gltf(
        filepath=os.path.join(OUT, "temple.glb"), export_format="GLB", export_yup=True,
        export_materials="EXPORT", export_image_format="NONE", export_normals=True, export_texcoords=True,
        export_draco_mesh_compression_enable=True, export_draco_mesh_compression_level=6,
        export_draco_position_quantization=16, export_draco_texcoord_quantization=14,
    )
    with open(os.path.join(OUT, "instances.json"), "w") as fh:
        json.dump(instances, fh, separators=(",", ":"))
    print("instances:", {k: len(v) for k, v in instances.items()})


if __name__ == "__main__":
    main()

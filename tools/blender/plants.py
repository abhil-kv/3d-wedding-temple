"""Coconut palm and banana plant prototypes (web space: y up). Instanced by the web viewer."""
import math
import random

from mathutils import Matrix, Vector

TAU = math.tau
UP = Vector((0, 1, 0))


def tube(buf, pts, radii, seg, v_scale=1.0, u_repeat=1.0):
    """Smooth tube along a polyline, with UVs running around (u) and along (v)."""
    rings, run = [], [0.0]
    for i, p in enumerate(pts):
        d = (pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]).normalized()
        a = d.orthogonal().normalized() if abs(d.y) < 0.2 else d.cross(Vector((0, 0, 1))).normalized()
        b = d.cross(a)
        rings.append([p + (a * math.cos(k / seg * TAU) + b * math.sin(k / seg * TAU)) * radii[i] for k in range(seg)])
        if i:
            run.append(run[-1] + (p - pts[i - 1]).length)
    for i in range(len(pts) - 1):
        for k in range(seg):
            j = (k + 1) % seg
            u0, u1 = k / seg * u_repeat, (k + 1) / seg * u_repeat
            buf.face([rings[i][k], rings[i][j], rings[i + 1][j], rings[i + 1][k]],
                     [(u0, run[i] / v_scale), (u1, run[i] / v_scale), (u1, run[i + 1] / v_scale), (u0, run[i + 1] / v_scale)])


def ovoid(buf, centre, axis, length, radius, seg=8):
    pts = [centre + axis * length * (t - 0.5) for t in (0, 0.08, 0.28, 0.55, 0.82, 1)]
    tube(buf, pts, [radius * k for k in (0.05, 0.55, 0.96, 1.0, 0.7, 0.08)], seg)


def arc(start, yaw, elevation, length, droop, n):
    """A stem that leaves at `elevation` and bends under its own weight."""
    pts, p = [start.copy()], start.copy()
    out = Vector((math.cos(yaw), 0, math.sin(yaw)))
    for i in range(n):
        e = elevation - droop * ((i + 0.5) / n) ** 1.4
        p = p + (out * math.cos(e) + UP * math.sin(e)) * (length / n)
        pts.append(p)
    return pts


def sample(pts, t):
    x = min(t, 0.9999) * (len(pts) - 1)
    i = int(x)
    return pts[i].lerp(pts[i + 1], x - i), (pts[i + 1] - pts[i]).normalized()


# ------------------------------------------------------------------ coconut palm
def frond(rachis_buf, leaf_buf, rng, start, yaw, elevation, length, droop, pairs, hang):
    pts = arc(start, yaw, elevation, length, droop, 10)
    tube(rachis_buf, pts, [0.075 * (1 - i / 11.5) for i in range(len(pts))], 4)
    side = Vector((-math.sin(yaw), 0, math.cos(yaw)))
    wide = 0.055 * 34 / pairs
    for k in range(pairs):
        t = 0.09 + 0.9 * k / pairs
        for s in (-1, 1):
            p, tangent = sample(pts, t + rng.uniform(-0.006, 0.006))
            reach = 1.45 * math.sin(math.pi * (0.14 + t * 0.8)) * rng.uniform(0.85, 1.1)
            lift = tangent.cross(side).normalized()
            if lift.y < 0:
                lift = -lift
            direction = (side * s * 0.78 + tangent * (0.5 + t * 0.45) + lift * rng.uniform(0.0, 0.22)).normalized()
            mid = p + direction * reach * 0.55 - UP * hang * reach * 0.12
            tip = p + direction * reach * 0.95 - UP * hang * reach * rng.uniform(0.38, 0.62)
            w0, w1 = tangent * wide * 0.5, tangent * wide
            leaf_buf.face([p - w0, p + w0, mid + w1, mid - w1], [(0.3, 0), (0.7, 0), (1, 0.55), (0, 0.55)])
            leaf_buf.face([mid - w1, mid + w1, tip], [(0, 0.55), (1, 0.55), (0.5, 1)])


def coconut_palm(Buf, seed, far=False):
    """About 10.5 m: ringed leaning trunk, fibrous crown, feathered fronds, nut bunches."""
    rng = random.Random(seed)
    parts = {n: Buf() for n in ("palm_bark", "palm_leaf", "palm_leaf_dry", "palm_rachis", "palm_sheath",
                                "coconut", "coconut_ripe", "palm_flower")}
    H, lean, sway = 9.6 + rng.uniform(-0.4, 0.9), rng.uniform(0.7, 1.9), rng.uniform(-0.35, 0.35)
    spine = lambda t: Vector((lean * t * t, H * t, sway * math.sin(t * math.pi)))

    # trunk: each leaf scar is a slight collar
    rings = 14 if far else 34
    pts, radii = [], []
    for i in range(rings + 1):
        t = i / rings
        r = 0.25 - 0.1 * t + 0.24 * max(0, 1 - t * 9) ** 2
        for off, k in ((0.0, 1.09), (0.55, 0.93)) if not far else ((0.0, 1.0),):
            if i == rings and off:
                continue
            pts.append(spine(min(1, t + off / rings)))
            radii.append(r * k * rng.uniform(0.97, 1.03))
    tube(parts["palm_bark"], pts, radii, 6 if far else 10, v_scale=1.6, u_repeat=2)

    crown = spine(1)
    top = (spine(1) - spine(0.95)).normalized()
    tube(parts["palm_sheath"], [crown - top * 0.35, crown + top * 0.15, crown + top * 0.6, crown + top * 1.0],
         [0.17, 0.29, 0.2, 0.04], 8)
    if not far:  # ragged fibre sheaths round the leaf bases
        for i in range(14):
            a = i * 2.39996
            out = Vector((math.cos(a), 0, math.sin(a)))
            across = Vector((-out.z, 0, out.x)) * rng.uniform(0.09, 0.17)
            base = crown + out * 0.18 - UP * rng.uniform(0.0, 0.35)
            tip = base + out * rng.uniform(0.25, 0.55) + UP * rng.uniform(-0.15, 0.6)
            parts["palm_sheath"].face([base - across, base + across, tip], [(0, 0), (1, 0), (0.5, 1)])

    count = 17 if far else 23
    for i in range(count):
        age = i / (count - 1)  # 0 young and upright, 1 old and hanging
        yaw = i * 2.39996 + rng.uniform(-0.2, 0.2)
        frond(parts["palm_rachis"], parts["palm_leaf"], rng, crown + UP * (0.45 - 0.55 * age), yaw,
              1.38 - 1.12 * age + rng.uniform(-0.12, 0.12), rng.uniform(3.9, 4.8) * (0.8 if age < 0.12 else 1),
              0.85 + 0.45 * age, 16 if far else 34, 0.35 + 0.45 * age)
    for i in range(1):  # spent fronds hanging against the trunk
        frond(parts["palm_sheath"], parts["palm_leaf_dry"], rng, crown - UP * 0.25, rng.uniform(0, TAU),
              -0.55 - rng.uniform(0, 0.4), rng.uniform(2.6, 3.6), 0.8, 12 if far else 22, 1.3)

    for b in range(3 if far else 4):
        a = b * TAU / 4 + rng.uniform(-0.4, 0.4) + seed
        out = Vector((math.cos(a), 0, math.sin(a)))
        hub = crown + out * 0.8 - UP * (0.85 + 0.18 * (b % 2))
        tube(parts["palm_rachis"], [crown - UP * 0.1, crown + out * 0.65 - UP * 0.2, hub], [0.07, 0.055, 0.04], 4)
        nuts = parts["coconut_ripe" if (b + seed) % 4 == 0 else "coconut"]
        for n in range(4 if far else 8):
            q = hub + Vector((rng.uniform(-0.3, 0.3), rng.uniform(-0.6, 0.05), rng.uniform(-0.3, 0.3)))
            axis = (UP + Vector((rng.uniform(-0.4, 0.4), 0, rng.uniform(-0.4, 0.4)))).normalized()
            ovoid(nuts, q, axis, 0.54, 0.215, 6 if far else 8)
    if not far:  # flower spray
        a = seed * 1.7
        root = crown + Vector((math.cos(a) * 0.25, 0.05, math.sin(a) * 0.25))
        for i in range(18):
            tube(parts["palm_flower"], arc(root, a + rng.uniform(-0.6, 0.6), rng.uniform(0.2, 1.0), rng.uniform(0.6, 1.0), 1.6, 4),
                 [0.014, 0.012, 0.011, 0.009, 0.006], 3)
    return parts


# ------------------------------------------------------------------ banana plant
def blade(parts, key, rng, mid, width, fold, tears):
    """A broad paddle leaf along `mid`: raised midrib, V-folded halves and wind tears."""
    buf = parts[key]
    n = len(mid) - 1
    torn = {s: set(rng.sample(range(3, n - 2), tears)) for s in (-1, 1)}
    frames = []
    for i, p in enumerate(mid):
        t = i / n
        d = (mid[min(i + 1, n)] - mid[max(i - 1, 0)]).normalized()
        side = d.cross(UP).normalized()
        up = side.cross(d).normalized()
        w = width * 0.5 * min(1.0, 0.25 + t * 4) * max(0.0, 1 - max(0.0, t - 0.55) ** 2 / 0.2025) ** 0.6
        frames.append((p, d, side, up, w))

    def point(i, s, u, shift=0.0):
        p, d, side, up, w = frames[i]
        ripple = math.sin(i * 1.9 + s * 2) * 0.045 * u * u
        return p + side * (s * w * u) + up * (w * fold * u - w * 0.55 * u * u + ripple) + d * (w * 0.28 * u + shift)

    cols = (0, 0.3, 0.65, 1.0)
    length = sum((b - a).length for a, b in zip(mid, mid[1:]))
    for s in (-1, 1):
        for i in range(n):
            for c in range(3):
                u0, u1 = cols[c], cols[c + 1]
                gap = -length / n * 0.33 if i + 1 in torn[s] else 0.0
                lead = length / n * 0.3 if i in torn[s] else 0.0
                quad = [point(i, s, u0, lead * u0), point(i, s, u1, lead * u1),
                        point(i + 1, s, u1, gap * u1), point(i + 1, s, u0, gap * u0)]
                uv = [(0.5 + s * u0 * 0.5, i / n), (0.5 + s * u1 * 0.5, i / n),
                      (0.5 + s * u1 * 0.5, (i + 1) / n), (0.5 + s * u0 * 0.5, (i + 1) / n)]
                buf.face(quad if s > 0 else quad[::-1], uv if s > 0 else uv[::-1])
    tube(parts["banana_rib"], [f[0] + f[3] * 0.012 for f in frames[:-1]], [0.034 * (1 - i / (n + 1)) for i in range(n)], 5)


def banana_stalk(parts, rng, base, height, radius):
    """Pseudostem built from wrapped leaf sheaths."""
    lean = Vector((rng.uniform(-0.08, 0.08), 0, rng.uniform(-0.08, 0.08)))
    pts = [base + UP * height * t + lean * t * t for t in (i / 10 for i in range(11))]
    tube(parts["banana_stem"], pts, [radius * (1.25 - 0.62 * i / 10) for i in range(11)], 14, v_scale=height)
    for i in range(7):
        a0 = i * 2.39996
        top = height * (0.28 + 0.1 * i)
        for k in range(5):
            quad, uv = [], []
            for dk, dt in ((0, 0), (1, 0), (1, 1), (0, 1)):
                t = dt * top / height
                a = a0 + (k + dk) / 5 * 2.6 * (1 - 0.85 * dt ** 3) + 1.1 * dt ** 3
                r = radius * (1.25 - 0.62 * t) + 0.012 + 0.03 * dt ** 4
                quad.append(base + UP * top * dt + lean * t * t + Vector((math.cos(a) * r, 0, math.sin(a) * r)))
                uv.append(((k + dk) / 5, dt))
            parts["banana_stem"].face(quad, uv)
    return pts[-1]


def banana_leaves(parts, rng, top, count, size):
    for i in range(count):
        age = i / max(1, count - 1)
        yaw = i * 2.39996 + rng.uniform(-0.25, 0.25)
        start = top - UP * (0.75 * age * size)
        stem = arc(start, yaw, 1.25 - 0.55 * age, 0.62 * size, 0.35, 4)
        tube(parts["banana_rib"], stem, [0.06 * size, 0.052 * size, 0.045 * size, 0.04 * size, 0.035 * size], 7)
        heading = stem[-1] - stem[-2]
        elevation = math.asin(max(-1, min(1, heading.normalized().y)))
        mid = arc(stem[-1], yaw, elevation, rng.uniform(2.0, 2.6) * size, 0.7 + 1.5 * age, 18)
        blade(parts, "banana_leaf", rng, mid, rng.uniform(0.82, 1.02) * size, 0.55 - 0.45 * age, 1 + int(3 * age))
    # the young leaf, still rolled
    tip = [top + UP * t * 1.25 * size + Vector((0.1 * t * t, 0, 0)) for t in (i / 8 for i in range(9))]
    tube(parts["banana_leaf"], tip, [0.075 * size * (1 - 0.9 * (i / 8) ** 1.5) for i in range(9)], 9, v_scale=1.3)


def banana_bunch(parts, rng, top):
    """A fruiting stalk on the +z side: hands of curved fruit and the purple flower bud."""
    stalk = [top + Vector(v) for v in ((0, -0.15, 0), (0, 0.2, 0.24), (0, 0.18, 0.5), (0, -0.12, 0.68),
                                       (0, -0.55, 0.73), (0, -1.05, 0.73), (0, -1.45, 0.73), (0, -1.75, 0.72))]
    tube(parts["banana_rib"], stalk, [0.075, 0.07, 0.065, 0.055, 0.048, 0.04, 0.028, 0.02], 7)
    for h in range(6):
        hub = top + Vector((0, -0.28 - 0.17 * h, 0.66 if h == 0 else 0.73))
        count = 11 - h // 2
        for f in range(count):
            a = f / count * TAU + h * 0.55
            out = Vector((math.cos(a), 0, math.sin(a)))
            size = 1.0 - 0.05 * h
            pts = [hub + out * r * size + UP * y * size for r, y in
                   ((0.04, 0), (0.14, -0.025), (0.215, 0.015), (0.255, 0.09), (0.265, 0.17), (0.262, 0.2))]
            tube(parts["banana_fruit"], pts, [0.02, 0.04, 0.047, 0.042, 0.022, 0.008], 6)
    bud = stalk[-1] - UP * 0.2
    ovoid(parts["banana_bud"], bud, -UP, 0.48, 0.14, 12)
    out = Vector((0.7, 0, 0.7)).normalized()
    side = Vector((-out.z, 0, out.x)) * 0.09
    base = bud + UP * 0.2
    mid = base + out * 0.2 - UP * 0.04
    parts["banana_bud"].face([base - side * 0.4, base + side * 0.4, mid + side, mid - side], [(0, 0), (1, 0), (1, 0.6), (0, 0.6)])
    parts["banana_bud"].face([mid - side, mid + side, mid + out * 0.14 + UP * 0.08], [(0, 0.6), (1, 0.6), (0.5, 1)])


def banana_plant(Buf, seed=5):
    """A fruiting banana plant about 5 m tall with a young sucker, as tied at a Kerala wedding."""
    rng = random.Random(seed)
    parts = {n: Buf() for n in ("banana_leaf", "banana_leaf_dry", "banana_rib", "banana_stem", "banana_fruit", "banana_bud")}
    base = Vector((0, 0, 0))
    top = banana_stalk(parts, rng, base, 3.0, 0.19)
    banana_leaves(parts, rng, top, 10, 1.0)
    banana_bunch(parts, rng, top)
    for i in range(3):  # withered leaves hanging down the stem
        yaw = 2.6 + i * 1.7
        mid = arc(top - UP * (0.7 + 0.35 * i), yaw, 0.1, 1.5, 1.75, 12)
        blade(parts, "banana_leaf_dry", rng, mid, 0.34, -0.8, 3)
    sucker = banana_stalk(parts, rng, Vector((-0.42, 0, -0.1)), 1.15, 0.085)
    banana_leaves(parts, rng, sucker, 5, 0.5)
    return parts

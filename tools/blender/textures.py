"""Generates tileable PBR texture sets (base colour, normal, roughness) for the temple."""
import os
import numpy as np
from PIL import Image

OUT = os.path.join(os.path.dirname(__file__), "..", "..", "public", "textures", "temple")
N = 1024
TAU = np.pi * 2
rng = np.random.default_rng(7)


def noise(beta, seed, sx=1.0, sy=1.0):
    """Periodic fractal noise in 0..1 (spectral synthesis, so it tiles perfectly)."""
    r = np.random.default_rng(seed)
    fx = np.fft.fftfreq(N)[None, :] * sx
    fy = np.fft.fftfreq(N)[:, None] * sy
    f = np.hypot(fx, fy)
    f[0, 0] = 1
    spec = np.fft.fft2(r.standard_normal((N, N))) / f ** beta
    spec[0, 0] = 0
    a = np.fft.ifft2(spec).real
    lo, hi = np.percentile(a, [0.5, 99.5])
    return np.clip((a - lo) / (hi - lo), 0, 1)


def mix(a, b, t):
    return np.array(a, float) * (1 - t[..., None]) + np.array(b, float) * t[..., None]


def bricks(cols, rows, gap, stagger=0.5, jitter=0.0, seed=3):
    """Returns (mask 0..1 inside a block with soft edges, per-block random value)."""
    y, x = np.mgrid[0:N, 0:N] / N
    if jitter:
        x = x + (noise(1.8, seed + 1) - 0.5) * jitter
        y = y + (noise(1.8, seed + 2) - 0.5) * jitter
    row = np.floor(y * rows).astype(int) % rows
    xs = x * cols + (row % 2) * stagger
    col = np.floor(xs).astype(int) % cols
    dx = np.minimum(xs % 1, 1 - xs % 1) / cols
    dy = np.minimum((y * rows) % 1, 1 - (y * rows) % 1) / rows
    edge = np.clip(np.minimum(dx, dy) / gap - 0.5, 0, 1)
    ids = np.random.default_rng(seed).random((rows, cols))[row, col]
    return edge, ids


def save(name, colour, height, rough, strength):
    Image.fromarray(np.clip(colour, 0, 255).astype(np.uint8)).save(f"{OUT}/{name}_color.jpg", quality=88)
    dx = (np.roll(height, -1, 1) - np.roll(height, 1, 1)) * strength
    dy = (np.roll(height, -1, 0) - np.roll(height, 1, 0)) * strength
    n = np.dstack([-dx, dy, np.ones_like(height)])
    n /= np.linalg.norm(n, axis=2, keepdims=True)
    Image.fromarray(((n * 0.5 + 0.5) * 255).astype(np.uint8)).save(f"{OUT}/{name}_normal.jpg", quality=90)
    r = (np.clip(rough, 0, 1) * 255).astype(np.uint8)
    Image.fromarray(np.dstack([r, r, r])).resize((512, 512)).save(f"{OUT}/{name}_rough.jpg", quality=85)


def main():
    os.makedirs(OUT, exist_ok=True)
    fine, mid, big = noise(0.6, 1), noise(1.4, 2), noise(2.1, 3)

    # Laterite: rust-red, deeply pitted blocks
    edge, ids = bricks(3, 6, 0.006, jitter=0.012)
    pits = np.clip((noise(1.1, 4) - 0.62) * 4, 0, 1)
    col = mix((128, 58, 34), (176, 96, 52), mid)
    col = col * (0.82 + 0.3 * ids + 0.2 * (fine - 0.5))[..., None]
    col = mix_img(col, (62, 34, 22), pits * 0.75)
    col = mix_img(col, (146, 112, 88), 1 - edge)
    col = mix_img(col, (58, 56, 30), np.clip((big - 0.68) * 2.5, 0, 0.5))  # monsoon moss
    save("laterite", col, edge * 0.55 + mid * 0.25 - pits * 0.4 + fine * 0.1, 0.88 + 0.1 * pits, 9)

    # Granite: speckled grey flags for paths and plinths
    edge, ids = bricks(4, 4, 0.004)
    col = mix((104, 98, 92), (150, 142, 132), mid) * (0.88 + 0.2 * ids)[..., None]
    speck = noise(0.15, 5)
    col = mix_img(col, (48, 44, 42), np.clip((speck - 0.68) * 5, 0, 0.8))
    col = mix_img(col, (206, 198, 186), np.clip((0.3 - speck) * 5, 0, 0.7))
    col = mix_img(col, (58, 52, 46), 1 - edge)
    save("granite", col, edge * 0.6 + fine * 0.18 + mid * 0.1, 0.42 + 0.3 * big + 0.25 * (1 - edge), 6)

    # Lime plaster, weathered
    streak = noise(1.6, 6, sx=0.12, sy=1.0)
    col = mix((226, 214, 188), (240, 231, 208), mid)
    col = mix_img(col, (150, 132, 100), np.clip((streak - 0.62) * 2, 0, 0.45))
    save("plaster", col, mid * 0.3 + fine * 0.12, 0.9 - 0.05 * mid, 4)

    # Teak: long grain
    grain = noise(1.3, 8, sx=0.04, sy=1.0)
    ring = np.abs(np.sin(grain * 38))
    col = mix((58, 30, 16), (128, 74, 38), grain * 0.65 + ring * 0.35)
    col = col * (0.9 + 0.2 * fine)[..., None]
    save("teak", col, ring * 0.25 + fine * 0.08, 0.38 + 0.25 * ring, 4)

    # Terracotta tile surface (one tile per UV square)
    col = mix((132, 54, 30), (184, 92, 50), mid) * (0.9 + 0.2 * fine)[..., None]
    col = mix_img(col, (52, 40, 28), np.clip((big - 0.55) * 2.2, 0, 0.75))  # weathering
    save("terracotta", col, mid * 0.3 + fine * 0.2, 0.72 + 0.2 * big, 4)

    # Copper roofing sheet with standing seams and verdigris
    edge, ids = bricks(6, 3, 0.004, stagger=0.0)
    patina = np.clip((noise(1.7, 9, sx=0.35) - 0.62) * 3.0, 0, 1)
    col = mix((184, 108, 66), (132, 74, 48), mid) * (0.9 + 0.18 * ids)[..., None]
    col = mix_img(col, (84, 138, 116), patina * 0.75)
    save("copper", col, (1 - edge) * 1.0 + mid * 0.08, 0.3 + 0.45 * patina, 5)
    plants()


def plants():
    """Trunk and leaf sets. Leaf textures run across in u (midrib at 0.5) and along in v."""
    fine, mid, big = noise(0.6, 11), noise(1.4, 12), noise(2.0, 13)
    y, x = np.mgrid[0:N, 0:N] / N

    fibre = noise(1.2, 14, sx=1.0, sy=0.06)
    scar = np.clip(1 - np.abs((y * 9 + (noise(1.8, 15) - 0.5) * 0.45) % 1 - 0.5) * 9, 0, 1)
    col = mix((92, 76, 60), (158, 140, 116), mid * 0.6 + fibre * 0.4) * (0.85 + 0.3 * fine)[..., None]
    col = mix_img(col, (54, 40, 30), scar * 0.8)
    col = mix_img(col, (96, 104, 70), np.clip((big - 0.66) * 2.5, 0, 0.6))  # lichen
    save("palmbark", col, fibre * 0.45 - scar * 0.5 + fine * 0.12, 0.92 + 0 * fine, 9)

    rib = np.exp(-((x - 0.5) / 0.035) ** 2)
    ribs = 0.5 + 0.5 * np.cos((x - 0.5) * TAU * 14)
    col = mix((46, 92, 26), (104, 146, 42), mid * 0.55 + y * 0.45) * (0.9 + 0.16 * ribs)[..., None]
    col = mix_img(col, (176, 184, 84), rib * 0.85)
    col = mix_img(col, (150, 112, 46), np.clip((y - 0.86) * 6 + (big - 0.6), 0, 0.8))  # sun-burnt tips
    save("palmleaf", col, ribs * 0.18 + rib * 0.6, 0.42 + 0.25 * mid, 5)

    d = np.abs(x - 0.5)
    wobble = (noise(1.7, 16) - 0.5) * 0.02
    vein = np.abs(((y + wobble) * 46 - d * 17) % 1 - 0.5) * 2  # lateral veins sweeping to the tip
    groove = np.clip(1 - vein * 2.2, 0, 1)
    rib = np.clip(1 - d / 0.03, 0, 1)
    col = mix((52, 108, 30), (112, 164, 46), mid * 0.5 + d * 0.7) * (0.93 + 0.12 * vein)[..., None]
    col = mix_img(col, (158, 186, 74), groove * 0.35)
    col = mix_img(col, (188, 196, 104), rib)
    edge = np.clip((d - 0.44) * 16 + (mid - 0.62) * 3, 0, 1)
    col = mix_img(col, (138, 104, 40), edge * 0.85)
    col = mix_img(col, (128, 134, 36), np.clip((big - 0.7) * 3, 0, 0.6))
    save("bananaleaf", col, vein * 0.4 + rib * 0.7 + fine * 0.05, 0.34 + 0.3 * mid + 0.3 * edge, 5)

    streak = noise(1.3, 17, sx=1.0, sy=0.05)
    blot = np.clip((noise(1.7, 18, sy=0.4) - 0.58) * 3.2, 0, 1)
    col = mix((106, 128, 48), (168, 170, 92), streak) * (0.9 + 0.2 * fine)[..., None]
    col = mix_img(col, (94, 58, 32), blot * 0.9)
    col = mix_img(col, (66, 40, 30), np.clip((streak - 0.72) * 3, 0, 0.6))
    save("bananastem", col, streak * 0.5 + fine * 0.05, 0.55 + 0.35 * blot, 6)


def mix_img(img, colour, t):
    return img * (1 - t[..., None]) + np.array(colour, float) * t[..., None]


if __name__ == "__main__":
    main()

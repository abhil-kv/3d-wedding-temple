import type { CameraKeyframe } from "../config/types";

export const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
export const smooth = (v: number) => { const t = clamp01(v); return t * t * (3 - 2 * t); };

/** Seeded PRNG so layouts are identical on every visit and every re-mount. */
export function seeded(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Monotone cubic (Fritsch–Carlson): smooth velocity through keyframes, never overshoots. */
function monotone(xs: number[], ys: number[]) {
  const n = xs.length;
  const d = xs.slice(1).map((x, i) => (ys[i + 1] - ys[i]) / (x - xs[i]));
  const m = xs.map((_, i) => {
    if (i === 0) return d[0];
    if (i === n - 1) return d[n - 2];
    return d[i - 1] * d[i] <= 0 ? 0 : (2 * d[i - 1] * d[i]) / (d[i - 1] + d[i]);
  });
  return (x: number) => {
    if (x <= xs[0]) return ys[0];
    if (x >= xs[n - 1]) return ys[n - 1];
    let i = 0;
    while (x > xs[i + 1]) i++;
    const h = xs[i + 1] - xs[i];
    const t = (x - xs[i]) / h, t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * ys[i] + (t3 - 2 * t2 + t) * h * m[i] + (-2 * t3 + 3 * t2) * ys[i + 1] + (t3 - t2) * h * m[i + 1];
  };
}

/** Returns a sampler writing [px,py,pz,tx,ty,tz,fov] into `out`. */
export function cameraPath(frames: CameraKeyframe[]) {
  const xs = frames.map((f) => f.at);
  const channels = [0, 1, 2, 3, 4, 5, 6].map((c) =>
    monotone(xs, frames.map((f) => (c < 3 ? f.position[c] : c < 6 ? f.target[c - 3] : f.fov))),
  );
  return (p: number, out: number[]) => {
    for (let c = 0; c < 7; c++) out[c] = channels[c](p);
    return out;
  };
}

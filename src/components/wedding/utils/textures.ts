import * as THREE from "three";
import { seeded } from "./animationUtils";

type Ctx = CanvasRenderingContext2D;

export function canvasTexture(w: number, h: number, draw: (c: Ctx) => void, colour = true) {
  const el = document.createElement("canvas");
  el.width = w;
  el.height = h;
  draw(el.getContext("2d", { willReadFrequently: true })!);
  const tex = new THREE.CanvasTexture(el);
  if (colour) tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  return tex;
}

/** Sobel filter turning a painted height field into a tangent-space normal map. */
function normalMap(w: number, h: number, strength: number, drawHeight: (c: Ctx) => void) {
  return canvasTexture(w, h, (c) => {
    drawHeight(c);
    const src = c.getImageData(0, 0, w, h).data;
    const out = c.createImageData(w, h);
    const at = (x: number, y: number) => src[(((y + h) % h) * w + ((x + w) % w)) * 4] / 255;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const dx = (at(x - 1, y) - at(x + 1, y)) * strength;
        const dy = (at(x, y + 1) - at(x, y - 1)) * -strength;
        const len = Math.hypot(dx, dy, 1), i = (y * w + x) * 4;
        out.data[i] = (dx / len) * 127 + 128;
        out.data[i + 1] = (-dy / len) * 127 + 128;
        out.data[i + 2] = (1 / len) * 127 + 128;
        out.data[i + 3] = 255;
      }
    }
    c.putImageData(out, 0, 0);
  }, false);
}

function speckle(c: Ctx, w: number, h: number, count: number, seed: number, alpha = 0.1) {
  const r = seeded(seed);
  for (let i = 0; i < count; i++) {
    c.fillStyle = r() > 0.5 ? `rgba(255,244,222,${alpha})` : `rgba(62,30,12,${alpha})`;
    c.fillRect(r() * w, r() * h, 1 + r() * 2.5, 1 + r() * 2.5);
  }
}

function petalRing(c: Ctx, x: number, y: number, radius: number, count: number, fill: boolean) {
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2;
    c.beginPath();
    c.ellipse(x + Math.cos(a) * radius * 0.55, y + Math.sin(a) * radius * 0.55, radius * 0.45, radius * 0.18, a, 0, Math.PI * 2);
    if (fill) c.fill();
    else c.stroke();
  }
}

/** Ashlar courses with a carved rosette frieze, shared by the colour and relief maps. */
function stoneLayout(c: Ctx, size: number, height: boolean) {
  const r = seeded(7);
  const rows = 8, rh = size / rows, bw = size / 4;
  c.fillStyle = height ? "#333" : "#b98a60";
  c.fillRect(0, 0, size, size);
  for (let y = 0; y < rows; y++) {
    for (let x = -1; x < 5; x++) {
      const bx = x * bw + (y % 2) * (bw / 2);
      const tone = r();
      const g = Math.round(150 + tone * 40);
      c.fillStyle = height ? `rgb(${g},${g},${g})` : `hsl(${23 + tone * 10}, ${44 + r() * 12}%, ${58 + r() * 11}%)`;
      c.fillRect(bx + 2, y * rh + 2, bw - 4, rh - 4);
    }
  }
  // carved frieze on one course
  const fy = rh * 3;
  c.fillStyle = height ? "#777" : "#bd8b5f";
  c.fillRect(0, fy, size, rh);
  c.fillStyle = height ? "#eee" : "#e7c295";
  c.fillRect(0, fy, size, rh * 0.09);
  c.fillRect(0, fy + rh * 0.91, size, rh * 0.09);
  for (let i = 0; i <= 8; i++) petalRing(c, (i * size) / 8, fy + rh / 2, rh * 0.38, 8, true);
  speckle(c, size, size, size * 22, 11, height ? 0.22 : 0.09);
}

export const stoneMaps = (size: number) => ({
  map: canvasTexture(size, size, (c) => stoneLayout(c, size, false)),
  normal: normalMap(size, size, 3.2, (c) => stoneLayout(c, size, true)),
});

export const marbleMaps = (size: number) => ({
  map: canvasTexture(size, size, (c) => {
    const r = seeded(19);
    c.fillStyle = "#eae1d0";
    c.fillRect(0, 0, size, size);
    for (let i = 0; i < 90; i++) {
      let x = r() * size, y = r() * size;
      c.strokeStyle = `rgba(${120 + r() * 40},${100 + r() * 30},${82 + r() * 20},${0.04 + r() * 0.16})`;
      c.lineWidth = r() * r() * 5 + 0.4;
      c.beginPath();
      c.moveTo(x, y);
      for (let j = 0; j < 12; j++) c.lineTo((x += (r() - 0.3) * size * 0.07), (y += (r() - 0.5) * size * 0.09));
      c.stroke();
    }
    speckle(c, size, size, size * 8, 23, 0.05);
    c.strokeStyle = "rgba(150,108,52,0.6)";
    c.lineWidth = size / 130;
    c.strokeRect(0, 0, size, size);
  }),
  normal: normalMap(size, size, 1.4, (c) => {
    c.fillStyle = "#aaa";
    c.fillRect(0, 0, size, size);
    c.strokeStyle = "#333";
    c.lineWidth = size / 90;
    c.strokeRect(0, 0, size, size);
  }),
});

function doorLayout(c: Ctx, w: number, h: number, height: boolean) {
  const r = seeded(3);
  c.fillStyle = height ? "#555" : "#3b170f";
  c.fillRect(0, 0, w, h);
  for (let i = 0; i < w * 1.2; i++) {
    const x = r() * w;
    c.strokeStyle = height ? `rgba(0,0,0,${r() * 0.25})` : r() > 0.5 ? `rgba(20,4,0,${r() * 0.5})` : `rgba(176,94,48,${r() * 0.22})`;
    c.lineWidth = r() * 2 + 0.4;
    c.beginPath();
    c.moveTo(x, 0);
    c.bezierCurveTo(x + (r() - 0.5) * 12, h * 0.33, x + (r() - 0.5) * 12, h * 0.66, x + (r() - 0.5) * 8, h);
    c.stroke();
  }
  const gild = height ? "#fff" : "#c99a4b";
  c.strokeStyle = c.fillStyle = gild;
  c.lineWidth = w * 0.02;
  c.strokeRect(w * 0.06, h * 0.012, w * 0.88, h * 0.976);
  const panels = 5, ph = (h * 0.94) / panels;
  for (let i = 0; i < panels; i++) {
    const y = h * 0.03 + i * ph;
    c.fillStyle = height ? "#222" : "rgba(14,3,0,0.45)";
    c.fillRect(w * 0.14, y + ph * 0.07, w * 0.72, ph * 0.86);
    c.fillStyle = gild;
    c.lineWidth = w * 0.022;
    c.strokeRect(w * 0.14, y + ph * 0.07, w * 0.72, ph * 0.86);
    c.lineWidth = w * 0.007;
    c.strokeRect(w * 0.19, y + ph * 0.13, w * 0.62, ph * 0.74);
    const rad = Math.min(w * 0.28, ph * 0.34);
    petalRing(c, w / 2, y + ph / 2, rad, 14, false);
    petalRing(c, w / 2, y + ph / 2, rad * 0.55, 10, true);
    for (const [dx, dy] of [[0.24, 0.18], [0.76, 0.18], [0.24, 0.82], [0.76, 0.82]]) petalRing(c, w * dx, y + ph * dy, w * 0.045, 6, true);
  }
}

export const doorMaps = (size: number) => ({
  map: canvasTexture(size / 2, (size * 3) / 2, (c) => doorLayout(c, size / 2, (size * 3) / 2, false)),
  normal: normalMap(size / 2, (size * 3) / 2, 4, (c) => doorLayout(c, size / 2, (size * 3) / 2, true)),
});

/** Carved stone lattice (jali): opaque stone with transparent star-shaped openings. */
export const jaliTexture = () =>
  canvasTexture(256, 256, (c) => {
    c.fillStyle = "#e6c49a";
    c.fillRect(0, 0, 256, 256);
    c.globalCompositeOperation = "destination-out";
    const hole = (x: number, y: number, rad: number, points: number) => {
      c.beginPath();
      for (let i = 0; i <= points * 2; i++) {
        const a = (i / (points * 2)) * Math.PI * 2, rr = i % 2 ? rad * 0.55 : rad;
        c.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
      }
      c.fill();
    };
    for (let y = 0; y <= 4; y++) {
      for (let x = 0; x <= 4; x++) {
        hole(x * 64, y * 64, 27, 8);
        hole(x * 64 + 32, y * 64 + 32, 17, 4);
      }
    }
  });

export const rangoliTexture = () =>
  canvasTexture(512, 512, (c) => {
    const rings: [number, number, string][] = [[240, 36, "#f3e2c0"], [214, 24, "#c8323f"], [176, 18, "#f2a01f"], [132, 14, "#f6d25a"], [92, 10, "#b81f4a"], [52, 8, "#fff0d2"]];
    for (const [rad, n, colour] of rings) {
      c.fillStyle = colour;
      petalRing(c, 256, 256, rad, n, true);
    }
  });

export const petalTexture = () =>
  canvasTexture(128, 128, (c) => {
    const g = c.createRadialGradient(64, 112, 6, 64, 56, 84);
    g.addColorStop(0, "#f6c2ae");
    g.addColorStop(0.32, "#c4243f");
    g.addColorStop(1, "#6f0b22");
    c.fillStyle = g;
    c.fillRect(0, 0, 128, 128);
    c.strokeStyle = "rgba(90,0,20,0.28)";
    for (let i = -7; i <= 7; i++) {
      c.beginPath();
      c.moveTo(64, 122);
      c.quadraticCurveTo(64 + i * 5, 70, 64 + i * 9, 6);
      c.stroke();
    }
  });

export const glowTexture = () =>
  canvasTexture(128, 128, (c) => {
    const g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, "rgba(255,230,180,0.85)");
    g.addColorStop(0.2, "rgba(255,184,96,0.35)");
    g.addColorStop(1, "rgba(255,140,50,0)");
    c.fillStyle = g;
    c.fillRect(0, 0, 128, 128);
  });

/** Wax seal pressed with the couple's initials. */
export const sealTexture = (initials: string, wax: string) =>
  canvasTexture(256, 256, (c) => {
    const r = seeded(41);
    c.fillStyle = wax;
    c.beginPath();
    for (let i = 0; i <= 40; i++) {
      const a = (i / 40) * Math.PI * 2, rr = 112 + r() * 12;
      c.lineTo(128 + Math.cos(a) * rr, 128 + Math.sin(a) * rr);
    }
    c.fill();
    c.strokeStyle = "#d8b56d";
    c.lineWidth = 5;
    c.beginPath();
    c.arc(128, 128, 86, 0, Math.PI * 2);
    c.stroke();
    c.fillStyle = "#f0d594";
    c.font = "72px 'Cormorant Garamond', Georgia, serif";
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.fillText(initials, 128, 134);
  });

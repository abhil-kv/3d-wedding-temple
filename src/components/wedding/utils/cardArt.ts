import { seeded } from "./animationUtils";

type Ctx = CanvasRenderingContext2D;
export interface CardLayout { width: number; height: number; aspect: number }

/** One size for both the 3D card and the DOM card, so the hand-over lines up exactly. */
export function cardLayout(vw: number, vh: number): CardLayout {
  const aspect = vh < 520 && vw > vh ? 1.6 : 5 / 7;
  const height = Math.min(vh * 0.94, (vw * 0.93) / aspect);
  return { width: height * aspect, height, aspect };
}

function petal(c: Ctx, len: number, wide: number, from: string, to: string) {
  const g = c.createLinearGradient(0, 0, len, 0);
  g.addColorStop(0, from);
  g.addColorStop(1, to);
  c.fillStyle = g;
  c.beginPath();
  c.moveTo(0, 0);
  c.bezierCurveTo(len * 0.3, -wide, len * 0.95, -wide * 1.05, len, -wide * 0.12);
  c.quadraticCurveTo(len * 0.93, 0, len, wide * 0.12);
  c.bezierCurveTo(len * 0.95, wide * 1.05, len * 0.3, wide, 0, 0);
  c.fill();
  c.strokeStyle = "rgba(90,20,30,0.18)";
  c.lineWidth = 1;
  c.stroke();
}

function bloom(c: Ctx, x: number, y: number, radius: number, colours: [string, string], layers: number, count: number, seed: number) {
  const r = seeded(seed);
  c.save();
  c.translate(x, y);
  c.shadowColor = "rgba(70,30,20,0.25)";
  c.shadowBlur = radius * 0.18;
  c.shadowOffsetY = radius * 0.06;
  for (let l = 0; l < layers; l++) {
    const len = radius * (1 - (l / layers) * 0.78);
    for (let i = 0; i < count; i++) {
      c.save();
      c.rotate((i / count) * Math.PI * 2 + l * 0.7 + r() * 0.3);
      petal(c, len * (0.9 + r() * 0.18), len * (Math.PI / count) * 1.05, colours[0], colours[1]);
      c.restore();
    }
  }
  c.fillStyle = "#c58a24";
  for (let i = 0; i < 16; i++) {
    c.beginPath();
    c.arc((r() - 0.5) * radius * 0.22, (r() - 0.5) * radius * 0.22, radius * 0.025, 0, Math.PI * 2);
    c.fill();
  }
  c.restore();
}

function leaf(c: Ctx, x: number, y: number, angle: number, len: number, dark: boolean) {
  c.save();
  c.translate(x, y);
  c.rotate(angle);
  petal(c, len, len * 0.26, dark ? "#2f4a2c" : "#4f6b3c", dark ? "#6d8656" : "#9aab72");
  c.strokeStyle = "rgba(230,235,200,0.6)";
  c.lineWidth = len * 0.012;
  c.beginPath();
  c.moveTo(0, 0);
  c.quadraticCurveTo(len * 0.5, len * 0.03, len * 0.92, 0);
  c.stroke();
  c.restore();
}

/** A corner arrangement drawn for the top-left; other corners are mirrored. */
function bouquet(c: Ctx, s: number, seed: number) {
  const r = seeded(seed);
  for (let i = 0; i < 18; i++) {
    const along = r();
    const horizontal = i % 2 === 0;
    const x = horizontal ? along * s * 2.3 : r() * s * 0.45;
    const y = horizontal ? r() * s * 0.45 : along * s * 2.3;
    leaf(c, x, y, (horizontal ? 0.15 : 1.4) + (r() - 0.5) * 1.6, s * (0.34 + r() * 0.34) * (1.25 - along * 0.5), r() > 0.5);
  }
  bloom(c, s * 0.42, s * 0.4, s * 0.55, ["#8e1232", "#e2788a"], 4, 9, seed + 1);
  bloom(c, s * 1.2, s * 0.2, s * 0.33, ["#e98a7c", "#ffe1d0"], 3, 8, seed + 2);
  bloom(c, s * 0.18, s * 1.18, s * 0.34, ["#e07e10", "#ffd36a"], 5, 13, seed + 3);
  bloom(c, s * 1.72, s * 0.14, s * 0.19, ["#c9921f", "#ffe9a8"], 3, 11, seed + 4);
  bloom(c, s * 0.12, s * 1.72, s * 0.19, ["#a51d42", "#f2a4ab"], 3, 7, seed + 5);
  c.fillStyle = "#fffaf0";
  c.strokeStyle = "rgba(150,110,60,0.5)";
  for (let i = 0; i < 26; i++) {
    const t = r();
    c.beginPath();
    c.arc(i % 2 ? t * s * 2.2 : r() * s * 0.6, i % 2 ? r() * s * 0.6 : t * s * 2.2, s * 0.024, 0, Math.PI * 2);
    c.fill();
    c.stroke();
  }
}

function archPath(c: Ctx, x: number, y: number, w: number, h: number) {
  const rise = Math.min(w * 0.34, h * 0.2);
  const cx = x + w / 2;
  c.beginPath();
  c.moveTo(x, y + h);
  c.lineTo(x, y + rise);
  c.bezierCurveTo(x, y + rise * 0.3, x + w * 0.3, y + rise * 0.36, cx, y);
  c.bezierCurveTo(x + w * 0.7, y + rise * 0.36, x + w, y + rise * 0.3, x + w, y + rise);
  c.lineTo(x + w, y + h);
  c.closePath();
}

/** Paints the floral card stationery (no text: the DOM supplies that, crisp and selectable). */
export function drawCardArt(aspect: number) {
  const height = aspect > 1 ? 1000 : 1500;
  const width = Math.round(height * aspect);
  const el = document.createElement("canvas");
  el.width = width;
  el.height = height;
  const c = el.getContext("2d")!;
  const u = Math.min(width, height) / 100;

  const paper = c.createRadialGradient(width / 2, height / 2, 0, width / 2, height / 2, height * 0.75);
  paper.addColorStop(0, "#fdf8ee");
  paper.addColorStop(1, "#efe1c6");
  c.fillStyle = paper;
  c.fillRect(0, 0, width, height);
  const r = seeded(61);
  for (let i = 0; i < 14000; i++) {
    c.fillStyle = r() > 0.5 ? "rgba(255,255,255,0.35)" : "rgba(130,100,60,0.07)";
    c.fillRect(r() * width, r() * height, 1 + r() * 2, 1 + r() * 2);
  }

  const foil = c.createLinearGradient(0, 0, width, height);
  ["#8d6a2a", "#e8cd85", "#a37c32", "#f3dc9c", "#8d6a2a"].forEach((colour, i) => foil.addColorStop(i / 4, colour));
  c.strokeStyle = foil;
  c.lineWidth = u * 0.9;
  c.strokeRect(u * 3, u * 3, width - u * 6, height - u * 6);
  c.lineWidth = u * 0.25;
  c.strokeRect(u * 4.8, u * 4.8, width - u * 9.6, height - u * 9.6);
  archPath(c, width * 0.09, height * 0.055, width * 0.82, height * 0.89);
  c.lineWidth = u * 0.4;
  c.stroke();

  const s = aspect > 1 ? u * 13 : u * 16;
  const corner = (x: number, y: number, sx: number, sy: number, scale: number, seed: number) => {
    c.save();
    c.translate(x, y);
    c.scale(sx * scale, sy * scale);
    bouquet(c, s, seed);
    c.restore();
  };
  corner(0, 0, 1, 1, 1, 100);
  corner(width, 0, -1, 1, 0.72, 200);
  corner(0, height, 1, -1, 0.66, 300);
  corner(width, height, -1, -1, 0.95, 400);
  return el;
}

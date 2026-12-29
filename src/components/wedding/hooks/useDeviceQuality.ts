import type { Quality } from "../config/types";

export interface QualitySettings {
  tier: Quality;
  dpr: number;
  petals: number;
  burst: number;
  dust: number;
  flowers: number; // density multiplier for garlands
  textureSize: number;
  antialias: boolean;
  grass: number; // blades
  foliage: number; // leaf density multiplier
  lampShadows: number; // lamps that cast real shadows
  ambientOcclusion: boolean;
}

const presets: Record<Quality, Omit<QualitySettings, "tier">> = {
  high: { dpr: 1.75, petals: 260, burst: 420, dust: 900, flowers: 1, textureSize: 512, antialias: true, grass: 42000, foliage: 1, lampShadows: 4, ambientOcclusion: true },
  medium: { dpr: 1.5, petals: 160, burst: 240, dust: 500, flowers: 0.75, textureSize: 512, antialias: true, grass: 18000, foliage: 0.6, lampShadows: 2, ambientOcclusion: false },
  low: { dpr: 1, petals: 80, burst: 120, dust: 220, flowers: 0.5, textureSize: 256, antialias: false, grass: 7000, foliage: 0.35, lampShadows: 0, ambientOcclusion: false },
};
const order: Quality[] = ["low", "medium", "high"];

/** The configured quality is a ceiling; weaker devices are stepped down. Client only. */
export function detectQuality(ceiling: Quality): QualitySettings {
  const forced = new URLSearchParams(window.location.search).get("quality") as Quality | null;
  let tier: Quality = "high";
  const nav = navigator as Navigator & { deviceMemory?: number };
  if (window.matchMedia("(pointer: coarse)").matches || window.innerWidth < 900) tier = "medium";
  if ((nav.deviceMemory ?? 8) <= 3 || (nav.hardwareConcurrency ?? 8) <= 4) tier = tier === "high" ? "medium" : "low";
  if (order.indexOf(ceiling) < order.indexOf(tier)) tier = ceiling;
  if (forced && order.includes(forced)) tier = forced;
  return { tier, ...presets[tier] };
}

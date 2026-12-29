import type { Range } from "../config/types";
import type { SceneState } from "./sceneState";

export function addDoorAnimation(tl: gsap.core.Timeline, state: SceneState, [from, to]: Range) {
  const duration = to - from;
  // A seam of light shows first, then the leaves swing and the hall floods with warmth.
  tl.to(state, { doorLight: 0.35, duration: 4, ease: "sine.in" }, from - 4);
  tl.to(state, { doorOpen: 1, duration, ease: "power2.inOut" }, from);
  tl.to(state, { doorLight: 1, duration, ease: "power1.inOut" }, from);
}

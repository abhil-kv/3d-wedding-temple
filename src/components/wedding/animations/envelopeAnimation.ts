import type { StageRanges } from "../config/types";
import type { SceneState } from "./sceneState";

/** Fire surges → envelope rises → flap opens → card slides out → card fills the screen. */
export function addEnvelopeAnimation(tl: gsap.core.Timeline, state: SceneState, s: StageRanges) {
  const span = ([from, to]: [number, number]) => to - from;
  tl.to(state, { flare: 1, duration: 4, ease: "power2.in" }, s.rise[0] - 3);
  tl.to(state, { flare: 0, duration: 6, ease: "power2.out" }, s.rise[0] + 3);
  tl.to(state, { rise: 1, duration: span(s.rise), ease: "none" }, s.rise[0]);
  tl.to(state, { open: 1, duration: span(s.open), ease: "power1.inOut" }, s.open[0]);
  tl.to(state, { cardOut: 1, duration: span(s.cardOut), ease: "power1.inOut" }, s.cardOut[0]);
  tl.to(state, { cardFit: 1, duration: span(s.cardFit), ease: "power2.inOut" }, s.cardFit[0]);
  tl.to(state, { petals: 0.55, duration: 8 }, s.rise[0]);
}

import gsap from "gsap";
import type { StageRanges } from "../config/types";
import type { SceneState } from "./sceneState";

/** Overlay elements are found by data-anim, so overlays stay free of animation code. */
export function addTextAnimations(tl: gsap.core.Timeline, root: HTMLElement, state: SceneState, s: StageRanges) {
  const q = gsap.utils.selector(root);
  const show = (name: string, at: number, duration = 2.4, stagger = 0.6) =>
    tl.fromTo(q(`[data-anim="${name}"]`), { autoAlpha: 0, y: 24 }, { autoAlpha: 1, y: 0, duration, stagger, ease: "power2.out" }, at);
  const hide = (name: string, at: number, duration = 2) =>
    tl.to(q(`[data-anim="${name}"]`), { autoAlpha: 0, y: -20, duration, ease: "power2.in" }, at);
  const fade = (name: string, from: number, to: number, at: number, duration: number) =>
    tl.fromTo(q(`[data-anim="${name}"]`), { autoAlpha: from }, { autoAlpha: to, duration, immediateRender: false }, at);

  tl.to(q('[data-anim="intro"]'), { autoAlpha: 0, y: -40, duration: s.introOut[1] - s.introOut[0] }, s.introOut[0]);

  show("approach", s.approachCaption[0]);
  hide("approach", s.approachCaption[1]);

  fade("name-scrim", 0, 1, s.names[0], 2);
  show("name", s.names[0], 2);
  hide("name", s.names[1]);
  fade("name-scrim", 1, 0, s.names[1], 2);

  show("mandap", s.mandapCaption[0]);
  hide("mandap", s.mandapCaption[1]);

  // The DOM card lands exactly over the 3D one, then the 3D one is retired.
  const swap = s.cardFit[1] - 0.5;
  tl.to(q('[data-anim="controls"]'), { autoAlpha: 0, duration: 2 }, s.cardFit[0]);
  fade("card-scrim", 0, 1, s.cardFit[0], s.cardFit[1] - s.cardFit[0]);
  fade("card", 0, 1, swap, 1.2);
  tl.to(state, { cardSwap: 1, duration: 0.6 }, swap + 1.2);

  const lines = q('[data-anim="card-line"]');
  const [from, to] = s.reveal;
  const each = 2;
  tl.fromTo(lines, { autoAlpha: 0, y: 16 }, { autoAlpha: 1, y: 0, duration: each, ease: "power2.out", stagger: (to - from - each) / Math.max(1, lines.length - 1) }, from);
  tl.to({}, { duration: 0 }, 100); // the sequence is always exactly 100 long
}

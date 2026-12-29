import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import type { TemplateConfig } from "../config/types";
import { createSceneState, type SceneState } from "./sceneState";
import { addDoorAnimation } from "./doorAnimation";
import { addCameraAnimation } from "./cameraAnimation";
import { addTextAnimations } from "./textAnimation";
import { addEnvelopeAnimation } from "./envelopeAnimation";

gsap.registerPlugin(ScrollTrigger);

/** Builds the single scrubbed timeline. All positions are percentages (total length 100). */
export function createMasterTimeline(root: HTMLElement, state: SceneState, template: TemplateConfig) {
  Object.assign(state, createSceneState());
  const s = template.stages;

  const tl = gsap.timeline({
    defaults: { ease: "none" },
    scrollTrigger: {
      trigger: root,
      start: "top top",
      end: () => `+=${window.innerHeight * template.scrollLength}`,
      pin: true,
      scrub: 0.8,
      anticipatePin: 1,
      invalidateOnRefresh: true,
    },
  });

  addCameraAnimation(tl, state);
  addDoorAnimation(tl, state, s.doors);

  tl.to(state, { gold: 1, duration: 13 }, 5);
  tl.to(state, { petals: 1, duration: 4 }, s.petals[0]);
  tl.to(state, { burst: 1, duration: s.petals[1] - s.petals[0] }, s.petals[0]);
  tl.to(state, { petals: 0.4, duration: 7 }, s.petals[1]);
  tl.to(state, { night: 1, duration: 26 }, 22);
  tl.to(state, { mandapGlow: 1, duration: 11 }, 35);
  addEnvelopeAnimation(tl, state, s);

  addTextAnimations(tl, root, state, s);
  return tl;
}

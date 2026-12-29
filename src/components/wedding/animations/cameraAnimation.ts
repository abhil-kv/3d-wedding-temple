import type { SceneState } from "./sceneState";

/** The timeline only drives linear progress; easing lives in the keyframe spline. */
export function addCameraAnimation(tl: gsap.core.Timeline, state: SceneState) {
  tl.to(state, { progress: 1, duration: 100, ease: "none" }, 0);
}

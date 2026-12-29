import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { cameraPath } from "../utils/animationUtils";
import { useWorld } from "../WorldContext";

/** Samples the template's keyframe spline at scroll progress and eases the camera toward it. */
export function CameraController() {
  const { state, template, config } = useWorld();
  const paths = useMemo(
    () => ({ landscape: cameraPath(template.camera.landscape), portrait: cameraPath(template.camera.portrait) }),
    [template],
  );
  const scratch = useRef({ out: new Array<number>(7).fill(0), pos: new THREE.Vector3(), target: new THREE.Vector3(), look: new THREE.Vector3(), ready: false, portrait: false });

  useFrame(({ camera, size, pointer, clock }, delta) => {
    const s = scratch.current;
    const cam = camera as THREE.PerspectiveCamera;
    const portrait = size.width / size.height < 0.85;
    const moving = config.experience.enableCameraAnimation;
    // With camera animation disabled, the view holds on a fixed composition per chapter.
    const holds = [0, 0.21, 0.35, 0.47, 0.6, 1];
    const p = moving ? state.progress : holds.reduce((a, b) => (Math.abs(b - state.progress) < Math.abs(a - state.progress) ? b : a));
    const o = paths[portrait ? "portrait" : "landscape"](p, s.out);

    s.pos.set(o[0], o[1], o[2]);
    s.target.set(o[3], o[4], o[5]);
    if (moving) {
      // A breath of handheld life and pointer parallax.
      s.pos.x += Math.sin(clock.elapsedTime * 0.23) * 0.14 + (portrait ? 0 : pointer.x * 0.35);
      s.pos.y += Math.sin(clock.elapsedTime * 0.31) * 0.09 + (portrait ? 0 : pointer.y * 0.18);
    }

    const snap = !s.ready || !moving || s.portrait !== portrait;
    const k = snap ? 1 : 1 - Math.exp(-Math.min(delta, 0.1) * 7);
    camera.position.lerp(s.pos, k);
    s.look.lerp(s.target, k);
    camera.lookAt(s.look);
    if (Math.abs(cam.fov - o[6]) > 0.01) {
      cam.fov += (o[6] - cam.fov) * k;
      cam.updateProjectionMatrix();
    }
    s.ready = true;
    s.portrait = portrait;
  });

  return null;
}

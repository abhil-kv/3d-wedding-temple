import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Environment } from "@react-three/drei";
import * as THREE from "three";
import { useWorld } from "../WorldContext";

const SUN_OFFSET = new THREE.Vector3(-34, 34, 30);
const duskFog = new THREE.Color("#7a3f34");
const nightFog = new THREE.Color("#1d1220");

/**
 * The sun's shadow map is fitted to the area in view and snapped to whole texels, giving several
 * times the detail of one map over the whole site without shimmering edges.
 */
export function TempleLighting() {
  const { state, quality, template } = useWorld();
  const sun = useRef<THREE.DirectionalLight>(null);
  const fog = useRef<THREE.FogExp2>(null);
  const hemi = useRef<THREE.HemisphereLight>(null);
  const points = useRef<THREE.Group>(null);
  const work = useRef({ focus: new THREE.Vector3(), last: new THREE.Vector3(1e9, 0, 0), frames: 0, view: new THREE.Matrix4(), inverse: new THREE.Matrix4(), v: new THREE.Vector3() });
  const size = quality.tier === "high" ? 4096 : 2048;

  useFrame(({ camera, gl, clock }) => {
    const l = sun.current;
    const w = work.current;
    fog.current?.color.copy(duskFog).lerp(nightFog, state.night);
    if (fog.current) fog.current.density = 0.0048 + state.night * 0.0035;
    if (hemi.current) hemi.current.intensity = 0.6 - state.night * 0.38;
    if (l) {
      l.intensity = 2.9 - state.night * 2.45;
      camera.getWorldDirection(w.v);
      const reach = THREE.MathUtils.clamp(camera.position.y * 2.6, 16, 34);
      w.focus.set(camera.position.x + w.v.x * reach, 0, camera.position.z + w.v.z * reach);
      // Wide at the opening view, tight once inside the walls.
      const half = THREE.MathUtils.clamp(reach * 1.5, 24, 48);
      if (quality.tier !== "low" && w.last.distanceTo(w.focus) > 1.5) {
        w.last.copy(w.focus);
        const cam = l.shadow.camera;
        w.view.lookAt(SUN_OFFSET, new THREE.Vector3(), THREE.Object3D.DEFAULT_UP);
        w.inverse.copy(w.view).invert();
        const texel = (2 * half) / size;
        w.focus.applyMatrix4(w.inverse);
        w.focus.x = Math.round(w.focus.x / texel) * texel;
        w.focus.y = Math.round(w.focus.y / texel) * texel;
        w.focus.applyMatrix4(w.view);
        l.target.position.copy(w.focus);
        l.target.updateMatrixWorld();
        l.position.copy(w.focus).add(SUN_OFFSET);
        Object.assign(cam, { left: -half, right: half, top: half, bottom: -half, near: 1, far: 140 });
        cam.updateProjectionMatrix();
        gl.shadowMap.needsUpdate = true;
      }
    }
    const t = clock.elapsedTime;
    const flicker = 1 + Math.sin(t * 9) * 0.05 + Math.sin(t * 23) * 0.03;
    const base = [30, 30, state.mandapGlow * 40, state.mandapGlow * (14 + state.flare * 40), state.doorLight * 40];
    points.current?.children.forEach((c, i) => {
      const light = c as THREE.PointLight;
      light.intensity = base[i] * flicker;
      if (light.castShadow && w.frames < 120) light.shadow.needsUpdate = true;
    });
    if (quality.tier !== "low" && w.frames === 119) gl.shadowMap.needsUpdate = true;
    w.frames++;
  });

  const lampShadow = (i: number) => i < Math.min(2, quality.lampShadows);

  return (
    <>
      <fogExp2 ref={fog} attach="fog" args={["#8a4a3c", 0.0048]} />
      <hemisphereLight ref={hemi} args={["#c7b4ff", "#5a2c16", 0.6]} />
      <directionalLight ref={sun} color="#ffbd80" intensity={2.9} position={SUN_OFFSET} castShadow={quality.tier !== "low"} shadow-mapSize={[size, size]} shadow-bias={-0.0003} shadow-normalBias={0.04} shadow-radius={2.5} />
      <directionalLight position={[24, 14, -18]} color="#8a78d8" intensity={0.45} />
      <group ref={points}>
        {([[-6.6, 6.9, 10.5], [6.6, 6.9, 10.5]] as const).map((p, i) => (
          <pointLight key={i} position={p} color="#ff9838" distance={22} decay={1.7} castShadow={lampShadow(i)} shadow-autoUpdate={false} shadow-mapSize={[512, 512]} shadow-bias={-0.004} />
        ))}
        <pointLight position={[0, 5.4, -49]} color="#ffb45c" distance={24} decay={1.7} />
        <pointLight position={[0, 3.1, -50.2]} color="#ff8a2a" distance={14} decay={1.8} />
        <pointLight position={[0, 4.5, -3]} color="#ffaa50" distance={30} decay={1.7} />
      </group>
      <Environment files={template.environmentHdr} environmentIntensity={0.32} />
    </>
  );
}

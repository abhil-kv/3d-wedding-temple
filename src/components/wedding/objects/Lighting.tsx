import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Environment } from "@react-three/drei";
import * as THREE from "three";
import { useWorld } from "../WorldContext";

const duskFog = new THREE.Color("#7c3f3c");
const nightFog = new THREE.Color("#2a121f");

/** All dynamic lights live here and stay mounted: changing the light count would recompile shaders. */
export function Lighting() {
  const { state, quality, template } = useWorld();
  const sun = useRef<THREE.DirectionalLight>(null);
  const shadow = quality.tier === "high" ? 4096 : 2048;
  const door = useRef<THREE.PointLight>(null);
  const mandap = useRef<THREE.PointLight>(null);
  const fire = useRef<THREE.PointLight>(null);
  const hemi = useRef<THREE.HemisphereLight>(null);
  const fog = useRef<THREE.FogExp2>(null);

  useFrame(({ clock }) => {
    fog.current?.color.copy(duskFog).lerp(nightFog, state.night);
    if (fog.current) fog.current.density = 0.0065 + state.night * 0.003;
    if (sun.current) sun.current.intensity = 3 - state.night * 2.45;
    if (hemi.current) hemi.current.intensity = 0.55 - state.night * 0.35;
    if (door.current) door.current.intensity = state.doorLight * 45;
    if (mandap.current) mandap.current.intensity = state.mandapGlow * 34;
    if (fire.current) fire.current.intensity = state.mandapGlow * (9 + state.flare * 26 + Math.sin(clock.elapsedTime * 11) * 1.6 + Math.sin(clock.elapsedTime * 23));
  });

  return (
    <>
      <fogExp2 ref={fog} attach="fog" args={["#7c3f3c", 0.0065]} />
      <ambientLight intensity={0.1} color="#ffd9b0" />
      <hemisphereLight ref={hemi} args={["#ffd2a8", "#3a1420", 0.85]} />
      <directionalLight
        ref={sun}
        position={[-40, 34, 22]}
        color="#ffc58a"
        intensity={2.3}
        castShadow={quality.tier !== "low"}
        shadow-mapSize={[shadow, shadow]}
        shadow-bias={-0.0004}
        shadow-normalBias={0.05}
        onUpdate={(l) => {
          l.target.position.set(0, 0, -20);
          l.target.updateMatrixWorld();
          Object.assign(l.shadow.camera, { left: -62, right: 62, top: 62, bottom: -62, near: 1, far: 170 });
          l.shadow.camera.updateProjectionMatrix();
        }}
      />
      <directionalLight position={[20, 12, -10]} color="#b56a8a" intensity={0.7} />
      <pointLight ref={door} position={[0, 4.5, -3]} color="#ffb45c" distance={40} decay={1.7} />
      <pointLight ref={mandap} position={[0, 6, -46]} color="#ffc06a" distance={34} decay={1.7} />
      <pointLight ref={fire} position={[0, 2.8, -50]} color="#ff7a2a" distance={16} decay={1.8} />
      {quality.tier !== "low" && <spotLight position={[0, 24, -34]} angle={0.5} penumbra={0.9} intensity={110} color="#ffe2b0" distance={60} decay={1.6} onUpdate={(l) => { l.target.position.set(0, 3, -52); l.target.updateMatrixWorld(); }} />}
      <Environment files={template.environmentHdr} environmentIntensity={0.34} />
    </>
  );
}

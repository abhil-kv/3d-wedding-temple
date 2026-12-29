import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { useGeometries } from "./useDisposable";
import { useWorld } from "../WorldContext";

const stops = {
  top: ["#120a1e", "#07050f"],
  mid: ["#4a1d33", "#1f0d22"],
  horizon: ["#d47a45", "#7a3128"],
};

/** Gradient sunset that deepens into night as the visitor moves inward. */
export function Sky() {
  const { state } = useWorld();
  const ref = useRef<THREE.Mesh>(null);
  const { geometry, material } = useGeometries(() => {
    const geometry = new THREE.SphereGeometry(400, 32, 24);
    const material = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false,
      uniforms: { top: { value: new THREE.Color() }, mid: { value: new THREE.Color() }, horizon: { value: new THREE.Color() }, night: { value: 0 } },
      vertexShader: `varying vec3 v; void main(){ v = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
      fragmentShader: `
        uniform vec3 top, mid, horizon; uniform float night; varying vec3 v;
        float hash(vec3 p){ return fract(sin(dot(p, vec3(12.9898,78.233,37.719))) * 43758.5453); }
        void main(){
          float h = max(v.y, 0.0);
          vec3 c = mix(horizon, mid, smoothstep(0.0, 0.16, h));
          c = mix(c, top, smoothstep(0.12, 0.55, h));
          vec3 cell = floor(v * 260.0);
          c += step(0.9975, hash(cell)) * smoothstep(0.1, 0.4, h) * (0.25 + 0.55 * night);
          gl_FragColor = vec4(c, 1.0);
          #include <colorspace_fragment>
        }`,
    });
    return { geometry, material };
  }, []);

  useFrame(({ camera }) => {
    for (const key of ["top", "mid", "horizon"] as const) {
      const [dusk, night] = stops[key];
      (material.uniforms[key].value as THREE.Color).set(dusk).lerp(tmp.set(night), state.night);
    }
    material.uniforms.night.value = state.night;
    ref.current?.position.copy(camera.position);
  });

  return <mesh ref={ref} geometry={geometry} material={material} frustumCulled={false} renderOrder={-1} dispose={null} />;
}
const tmp = new THREE.Color();

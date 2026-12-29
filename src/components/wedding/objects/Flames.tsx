import { useLayoutEffect, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { useGeometries } from "./useDisposable";
import type { Vec3 } from "../config/types";

const vertexShader = /* glsl */ `
  uniform float uTime;
  varying vec2 vUv;
  varying float vPhase;
  void main() {
    vUv = uv;
    vec3 base = (modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
    float size = length(instanceMatrix[0].xyz);
    vPhase = fract(sin(dot(base.xz, vec2(12.9898, 78.233))) * 43758.5453) * 6.28;
    // Turn to face the camera while staying upright; the tip sways and stretches.
    vec3 right = normalize(vec3(viewMatrix[0][0], 0.0, viewMatrix[2][0]));
    float h = position.y;
    float sway = (sin(uTime * 6.3 + vPhase) * 0.09 + sin(uTime * 14.7 + vPhase * 2.0) * 0.045) * h * h;
    float stretch = 1.0 + sin(uTime * 9.1 + vPhase * 3.0) * 0.1 + sin(uTime * 21.0 + vPhase) * 0.05;
    vec3 world = base + right * (position.x + sway) * size + vec3(0.0, h * stretch * size, 0.0);
    gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.0);
  }
`;

const fragmentShader = /* glsl */ `
  uniform float uTime;
  varying vec2 vUv;
  varying float vPhase;
  void main() {
    vec2 p = vec2((vUv.x - 0.5) * 2.0, vUv.y);
    p.x += sin(p.y * 7.0 - uTime * 11.0 + vPhase) * 0.07 * p.y;
    // Teardrop: round at the wick, drawn out to a point.
    float width = 0.72 * sqrt(max(p.y, 0.0) * 3.2) * pow(max(1.0 - p.y, 0.0), 0.85);
    float d = abs(p.x) / max(width, 0.001);
    float body = smoothstep(1.0, 0.45, d) * smoothstep(0.02, 0.12, p.y);
    float core = smoothstep(0.75, 0.1, d) * smoothstep(0.7, 0.18, p.y) * smoothstep(0.08, 0.22, p.y);
    vec3 colour = mix(vec3(1.4, 0.22, 0.01), vec3(2.2, 0.85, 0.08), smoothstep(0.8, 0.25, p.y));
    colour = mix(colour, vec3(2.8, 2.0, 0.9), core * 0.85);
    float blue = smoothstep(0.24, 0.06, p.y) * smoothstep(1.0, 0.3, d);
    colour = mix(colour, vec3(0.12, 0.3, 1.3), blue);
    gl_FragColor = vec4(colour, body * 0.95);
  }
`;

/** Any number of living oil-lamp flames in one draw call. */
export function Flames({ at, size = 0.5, sizes }: { at: Vec3[]; size?: number; sizes?: number[] }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const geo = useGeometries(() => {
    const plane = new THREE.PlaneGeometry(0.55, 1);
    plane.translate(0, 0.5, 0);
    const material = new THREE.ShaderMaterial({
      vertexShader, fragmentShader, transparent: true, depthWrite: false, uniforms: { uTime: { value: 0 } },
    });
    return { plane, material };
  }, []);

  useLayoutEffect(() => {
    const m = new THREE.Matrix4();
    at.forEach((p, i) => {
      const s = sizes?.[i] ?? size;
      ref.current!.setMatrixAt(i, m.makeScale(s, s, s).setPosition(...p));
    });
    ref.current!.instanceMatrix.needsUpdate = true;
  }, [at, size, sizes]);

  useFrame(({ clock }) => {
    geo.material.uniforms.uTime.value = clock.elapsedTime;
  });

  return <instancedMesh key={at.length} ref={ref} args={[geo.plane, geo.material, at.length]} frustumCulled={false} dispose={null} />;
}

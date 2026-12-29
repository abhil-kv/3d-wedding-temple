import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { useGeometries } from "./useDisposable";
import { seeded } from "../utils/animationUtils";
import type { Vec3 } from "../config/types";
import { useWorld } from "../WorldContext";

const flameVertex = /* glsl */ `
  varying vec2 vUv;
  void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
`;
const flameFragment = /* glsl */ `
  uniform float uTime, uSeed;
  varying vec2 vUv;
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
  }
  void main() {
    vec2 uv = vUv;
    float n = noise(vec2(uv.x * 4.0 + uSeed, uv.y * 3.2 - uTime * 3.1)) * 0.65
            + noise(vec2(uv.x * 9.0 - uSeed, uv.y * 7.0 - uTime * 5.3)) * 0.35;
    float x = (uv.x - 0.5) * 2.0 + (n - 0.5) * 0.8 * uv.y;
    float shape = 1.0 - smoothstep(0.0, 1.0, abs(x) / max(0.04, 0.85 * (1.0 - uv.y * 0.85)));
    float body = smoothstep(0.08, 0.6, shape * (1.25 - uv.y) + (n - 0.55) * 0.9) * smoothstep(0.0, 0.08, uv.y) * smoothstep(1.0, 0.75, uv.y);
    vec3 colour = mix(vec3(1.6, 0.18, 0.02), vec3(2.6, 1.0, 0.12), smoothstep(0.15, 0.7, body));
    colour = mix(colour, vec3(3.0, 2.3, 1.1), smoothstep(0.75, 1.0, body) * (1.0 - uv.y));
    gl_FragColor = vec4(colour * 0.8, body * 0.7);
  }
`;
const emberVertex = /* glsl */ `
  attribute vec3 seed;
  uniform float uTime, uScale, uFlare;
  varying float vAlpha;
  void main() {
    float life = fract(uTime * (0.16 + seed.x * 0.28) + seed.y);
    float spread = 0.25 + life * (0.7 + uFlare * 1.6);
    vec3 p = vec3(sin(seed.z * 40.0 + uTime * 1.7) * spread * seed.x, life * (2.6 + seed.z * 2.2 + uFlare * 2.0), cos(seed.y * 40.0 + uTime * 1.3) * spread * seed.z);
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = min(uScale * (0.035 + 0.04 * seed.z) * (1.0 - life) / max(-mv.z, 0.5), 14.0);
    vAlpha = (1.0 - life) * smoothstep(0.0, 0.08, life);
  }
`;
const emberFragment = /* glsl */ `
  varying float vAlpha;
  void main() { float a = smoothstep(0.5, 0.0, length(gl_PointCoord - 0.5)); gl_FragColor = vec4(3.0, 1.3, 0.35, a * vAlpha); }
`;

/** Shader flames plus rising embers. `state.flare` makes it surge as the envelope is born. */
export function Fire({ position }: { position: Vec3 }) {
  const { state, quality } = useWorld();
  const geo = useGeometries(() => {
    const plane = new THREE.PlaneGeometry(1.15, 1.9);
    plane.translate(0, 0.95, 0);
    const flames = [0, 1, 2, 3].map((i) =>
      new THREE.ShaderMaterial({
        vertexShader: flameVertex, fragmentShader: flameFragment, transparent: true, depthWrite: false,
        blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { uTime: { value: 0 }, uSeed: { value: i * 7.3 } },
      }),
    );
    const count = quality.tier === "low" ? 60 : 180;
    const r = seeded(29);
    const embers = new THREE.BufferGeometry();
    embers.setAttribute("position", new THREE.BufferAttribute(new Float32Array(count * 3), 3));
    embers.setAttribute("seed", new THREE.BufferAttribute(Float32Array.from({ length: count * 3 }, r), 3));
    const emberMaterial = new THREE.ShaderMaterial({
      vertexShader: emberVertex, fragmentShader: emberFragment, transparent: true, depthWrite: false,
      blending: THREE.AdditiveBlending, uniforms: { uTime: { value: 0 }, uScale: { value: 1 }, uFlare: { value: 0 } },
    });
    return { plane, embers, emberMaterial, f0: flames[0], f1: flames[1], f2: flames[2], f3: flames[3] };
  }, [quality.tier]);
  const flames = [geo.f0, geo.f1, geo.f2, geo.f3];

  useFrame(({ clock, size, viewport }) => {
    for (const f of flames) f.uniforms.uTime.value = clock.elapsedTime;
    geo.emberMaterial.uniforms.uTime.value = clock.elapsedTime;
    geo.emberMaterial.uniforms.uScale.value = size.height * viewport.dpr;
    geo.emberMaterial.uniforms.uFlare.value = state.flare;
  });

  return (
    <group position={position}>
      {flames.map((material, i) => (
        <mesh key={i} geometry={geo.plane} material={material} rotation-y={(i * Math.PI) / 4} scale={i % 2 ? 0.8 : 1} dispose={null} />
      ))}
      <points geometry={geo.embers} material={geo.emberMaterial} frustumCulled={false} dispose={null} />
    </group>
  );
}

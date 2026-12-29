import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { ShaderPass } from "three/examples/jsm/postprocessing/ShaderPass.js";
import { OcclusionPass } from "./occlusion";
import { AtmospherePass, MotionBlurPass, ScenePass, type CinematicFx } from "./cinematic/passes";
import { useWorld } from "../WorldContext";

/**
 * Display-space grade: lift / gamma / gain that moves from golden hour to a cool night, vibrance that
 * spares already rich colour, halation round the flames, a soft vignette and fine grain.
 */
const grade = {
  uniforms: { tDiffuse: { value: null }, uTime: { value: 0 }, uNight: { value: 0 }, uTexel: { value: new THREE.Vector2() } },
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: `
    uniform sampler2D tDiffuse; uniform float uTime, uNight; uniform vec2 uTexel; varying vec2 vUv;
    const vec3 LUMA = vec3(0.2126, 0.7152, 0.0722);
    void main(){
      vec2 off = (vUv - 0.5) * dot(vUv - 0.5, vUv - 0.5) * 0.004; // faint lens fringing toward the corners
      vec3 c = vec3(texture2D(tDiffuse, vUv - off).r, texture2D(tDiffuse, vUv).g, texture2D(tDiffuse, vUv + off).b);
      // halation: bright flames bleed a little red into the dark round them
      float halo = 0.0;
      for (int i = 0; i < 8; i++) {
        float a = float(i) * 0.7854;
        halo += smoothstep(0.82, 1.0, dot(texture2D(tDiffuse, vUv + vec2(cos(a), sin(a)) * uTexel * 5.0).rgb, LUMA));
      }
      c += vec3(0.11, 0.035, 0.008) * halo / 8.0 * (1.0 - c);
      vec3 lift = mix(vec3(-0.004, 0.006, 0.016), vec3(-0.008, 0.002, 0.024), uNight);
      vec3 gamma = mix(vec3(1.02, 1.0, 0.96), vec3(0.98, 0.99, 1.04), uNight);
      vec3 gain = mix(vec3(1.045, 1.0, 0.945), vec3(1.035, 0.99, 0.965), uNight);
      c = pow(clamp(c * gain + lift * (1.0 - c), 0.0, 1.0), 1.0 / gamma);
      c = mix(c, c * c * (3.0 - 2.0 * c), 0.3);                      // filmic contrast
      float chroma = max(c.r, max(c.g, c.b)) - min(c.r, min(c.g, c.b));
      c = mix(vec3(dot(c, LUMA)), c, 1.0 + 0.22 * (1.0 - chroma));    // vibrance
      c *= 1.0 - 0.3 * smoothstep(0.35, 0.95, length(vUv - 0.5));     // vignette
      c = c * 0.985 + 0.008;                                          // lifted film black
      c += (fract(sin(dot(vUv * (1.0 + fract(uTime)), vec2(12.9898, 78.233))) * 43758.5453) - 0.5) * 0.022;
      gl_FragColor = vec4(c, 1.0);
    }`,
};

const noFx: CinematicFx = { lamps: () => [], haze: () => [] };

/**
 * Finishing chain: multisampled scene, contact shade, light in the air and heat shimmer, motion blur,
 * bloom on true highlights, tone map, grade.
 */
function Composer({ samples, occlusion, blurSamples, fx }: { samples: number; occlusion: boolean; blurSamples: number; fx: CinematicFx }) {
  const { state } = useWorld();
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const size = useThree((s) => s.size);
  const dpr = useThree((s) => s.viewport.dpr);
  const passes = useMemo(() => {
    const composer = new EffectComposer(gl, new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType }));
    const render = new ScenePass(scene, camera, samples);
    const depth = () => render.target.depthTexture;
    const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.22, 0.45, 1.7);
    const output = new OutputPass();
    const finish = new ShaderPass(grade);
    const all = [
      render,
      ...(occlusion ? [new OcclusionPass(camera, depth)] : []),
      new AtmospherePass(camera, depth, fx),
      new MotionBlurPass(scene, camera, depth, blurSamples),
      bloom, output, finish,
    ];
    all.forEach((p) => composer.addPass(p));
    return { composer, finish, all };
  }, [gl, scene, camera, samples, occlusion, blurSamples, fx]);
  const current = useRef(passes);

  useEffect(() => {
    current.current = passes;
    return () => {
      passes.all.forEach((p) => p.dispose());
      passes.composer.dispose();
    };
  }, [passes]);

  useEffect(() => {
    passes.composer.setPixelRatio(dpr);
    passes.composer.setSize(size.width, size.height);
    passes.finish.uniforms.uTexel.value.set(1 / size.width, 1 / size.height);
  }, [passes, size, dpr]);

  useFrame(({ clock }, delta) => {
    current.current.finish.uniforms.uTime.value = clock.elapsedTime;
    current.current.finish.uniforms.uNight.value = state.night;
    current.current.composer.render(delta);
  }, 1);
  return null;
}

export function Effects({ fx = noFx }: { fx?: CinematicFx }) {
  const { quality } = useWorld();
  const high = quality.tier === "high";
  return quality.tier === "low" ? null : <Composer samples={high ? 4 : 2} occlusion={quality.ambientOcclusion} blurSamples={high ? 14 : 8} fx={fx} />;
}

/** Enables shadows once, and redraws the shadow map only when something that casts them changes. */
export function Shadows() {
  const { quality, state } = useWorld();
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  const last = useRef({ door: -1, frames: 0 });

  useEffect(() => {
    if (quality.tier === "low") return;
    gl.shadowMap.enabled = true;
    gl.shadowMap.type = THREE.PCFShadowMap;
    gl.shadowMap.autoUpdate = false;
    last.current = { door: -1, frames: 0 };
  }, [gl, quality.tier]);

  useFrame(() => {
    if (quality.tier === "low") return;
    const l = last.current;
    // The first frames catch late-mounting meshes and models.
    if (l.frames < 3 || (l.frames < 600 && l.frames % 45 === 0)) {
      scene.traverse((o) => {
        const mesh = o as THREE.Mesh;
        if (mesh.isMesh && (mesh.material as THREE.MeshStandardMaterial).isMeshStandardMaterial) {
          mesh.castShadow = !(mesh.material as THREE.Material).transparent && !mesh.userData.noCast;
          mesh.receiveShadow = true;
        }
      });
      gl.shadowMap.needsUpdate = true;
    }
    if (Math.abs(l.door - state.doorOpen) > 0.004) {
      l.door = state.doorOpen;
      gl.shadowMap.needsUpdate = true;
    }
    l.frames++;
  });
  return null;
}

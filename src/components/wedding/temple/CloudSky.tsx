import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { useGeometries } from "../objects/useDisposable";
import { seeded } from "../utils/animationUtils";
import { useWorld } from "../WorldContext";

const TILES = 12;

/** Tileable 3D fractal value noise for the clouds. */
function noiseTexture(size: number) {
  const data = new Uint8Array(size ** 3);
  const r = seeded(97);
  const octaves = [4, 8, 16, 32].map((n) => ({ n, v: Float32Array.from({ length: n ** 3 }, r) }));
  const s = (t: number) => t * t * (3 - 2 * t);
  let i = 0;
  for (let z = 0; z < size; z++) {
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        let sum = 0, amp = 0.53;
        for (const { n, v } of octaves) {
          const fx = (x / size) * n, fy = (y / size) * n, fz = (z / size) * n;
          const x0 = fx | 0, y0 = fy | 0, z0 = fz | 0;
          const x1 = (x0 + 1) % n, y1 = (y0 + 1) % n, z1 = (z0 + 1) % n;
          const tx = s(fx - x0), ty = s(fy - y0), tz = s(fz - z0);
          const at = (a: number, b: number, c: number) => v[(c * n + b) * n + a];
          const low = at(x0, y0, z0) * (1 - tx) + at(x1, y0, z0) * tx, lowB = at(x0, y1, z0) * (1 - tx) + at(x1, y1, z0) * tx;
          const high = at(x0, y0, z1) * (1 - tx) + at(x1, y0, z1) * tx, highB = at(x0, y1, z1) * (1 - tx) + at(x1, y1, z1) * tx;
          sum += ((low * (1 - ty) + lowB * ty) * (1 - tz) + (high * (1 - ty) + highB * ty) * tz) * amp;
          amp *= 0.5;
        }
        data[i++] = Math.min(255, sum * 255);
      }
    }
  }
  const tex = new THREE.Data3DTexture(data, size, size, size);
  tex.format = THREE.RedFormat;
  tex.wrapS = tex.wrapT = tex.wrapR = THREE.RepeatWrapping;
  tex.minFilter = tex.magFilter = THREE.LinearFilter;
  tex.unpackAlignment = 1;
  tex.needsUpdate = true;
  return tex;
}

const vertex = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

/** Ray-marches a cloud layer into a latitude–longitude map of the upper sky. */
const march = /* glsl */ `
  precision highp sampler3D;
  uniform sampler3D uNoise;
  uniform float uTime, uNight;
  varying vec2 vUv;
  const float BASE = 1.0, TOP = 1.55;
  const vec3 SUN = normalize(vec3(-0.55, 0.16, -0.82));

  float density(vec3 p) {
    float h = (p.y - BASE) / (TOP - BASE);
    vec3 q = p * 0.23 + vec3(uTime * 0.004, 0.0, uTime * 0.0015);
    float n = texture(uNoise, q).r + 0.35 * texture(uNoise, q * 3.1).r - 0.17;
    float shape = smoothstep(0.0, 0.2, h) * smoothstep(1.0, 0.45, h);
    return clamp((n - 0.53) * 4.2, 0.0, 1.0) * shape;
  }

  void main() {
    float az = (vUv.x - 0.5) * 6.28318;
    float el = vUv.y * vUv.y * 1.5708; // more texels near the horizon
    vec3 d = vec3(cos(el) * sin(az), sin(el), -cos(el) * cos(az));
    float h = max(d.y, 0.0);
    float toSun = max(dot(d, SUN), 0.0);

    vec3 horizon = mix(vec3(0.82, 0.32, 0.12), vec3(0.17, 0.07, 0.13), uNight);
    vec3 mid = mix(vec3(0.2, 0.085, 0.19), vec3(0.03, 0.022, 0.085), uNight);
    vec3 zenith = mix(vec3(0.022, 0.035, 0.13), vec3(0.004, 0.006, 0.026), uNight);
    vec3 sky = mix(horizon, mid, smoothstep(0.0, 0.2, h));
    sky = mix(sky, zenith, smoothstep(0.14, 0.7, h));
    float glow = 1.0 - 0.75 * uNight;
    sky += vec3(1.6, 0.7, 0.25) * (pow(toSun, 12.0) * 0.55 + pow(toSun, 600.0) * 3.0) * glow;

    vec3 colour = sky;
    float alpha = 0.0;
    vec3 light = vec3(0.0);
    if (d.y > 0.015) {
      float t = BASE / d.y, span = min((TOP - BASE) / d.y, 3.0);
      float jitter = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453);
      float stepLen = span / 28.0;
      for (int i = 0; i < 28; i++) {
        vec3 p = d * (t + stepLen * (float(i) + jitter));
        float den = density(p);
        if (den > 0.001) {
          float shadow = density(p + SUN * 0.09) + density(p + SUN * 0.22) + density(p + vec3(0.0, 0.2, 0.0));
          float lit = exp(-shadow * 1.6);
          vec3 sunColour = mix(vec3(1.05, 0.4, 0.18), vec3(0.17, 0.09, 0.18), uNight);
          vec3 ambient = mix(vec3(0.1, 0.055, 0.13), vec3(0.018, 0.015, 0.045), uNight);
          vec3 c = ambient + sunColour * lit * (0.45 + 1.4 * pow(toSun, 4.0));
          float a = 1.0 - exp(-den * stepLen * 9.0);
          light += c * a * (1.0 - alpha);
          alpha += a * (1.0 - alpha);
          if (alpha > 0.98) break;
        }
      }
      float far = smoothstep(0.015, 0.2, d.y);
      colour = sky * (1.0 - alpha * far) + light * far;
    }
    gl_FragColor = vec4(colour, 1.0);
  }
`;

const domeVertex = `varying vec3 v; void main(){ v = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const domeFragment = /* glsl */ `
  uniform sampler2D uSky; uniform float uNight; varying vec3 v;
  float hash(vec3 p){ return fract(sin(dot(p, vec3(12.9898,78.233,37.719))) * 43758.5453); }
  void main(){
    vec3 d = normalize(v);
    float el = asin(clamp(d.y, 0.0, 1.0));
    vec2 uv = vec2(atan(d.x, -d.z) / 6.28318 + 0.5, sqrt(el / 1.5708));
    vec3 c = texture2D(uSky, uv).rgb;
    float dark = 1.0 - smoothstep(0.05, 0.25, dot(c, vec3(0.33)));
    c += step(0.9978, hash(floor(d * 300.0))) * smoothstep(0.15, 0.5, d.y) * dark * uNight * 0.7;
    gl_FragColor = vec4(c, 1.0);
    #include <colorspace_fragment>
  }
`;

/**
 * Volumetric evening clouds. Marching is costly, so the sky map is repainted one strip per frame
 * into a back buffer and swapped when complete.
 */
export function CloudSky() {
  const { state, quality } = useWorld();
  const dome = useRef<THREE.Mesh>(null);
  const progress = useRef({ tile: 0, first: true, front: 0, time: 0, night: 0 });

  const res = useGeometries(() => {
    const [w, h] = quality.tier === "high" ? [2048, 768] : quality.tier === "medium" ? [1280, 512] : [768, 320];
    const target = () => new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, depthBuffer: false, wrapS: THREE.RepeatWrapping });
    const a = target(), b = target();
    const noise = noiseTexture(64);
    const marcher = new THREE.ShaderMaterial({
      vertexShader: vertex, fragmentShader: march, depthTest: false, depthWrite: false,
      uniforms: { uNoise: { value: noise }, uTime: { value: 0 }, uNight: { value: 0 } },
    });
    const quad = new THREE.PlaneGeometry(2, 2);
    const scene = new THREE.Scene();
    scene.add(new THREE.Mesh(quad, marcher));
    const camera = new THREE.OrthographicCamera();
    const sphere = new THREE.SphereGeometry(420, 48, 32);
    const material = new THREE.ShaderMaterial({
      vertexShader: domeVertex, fragmentShader: domeFragment, side: THREE.BackSide, depthWrite: false,
      uniforms: { uSky: { value: a.texture }, uNight: { value: 0 } },
    });
    const holder = { dispose() {}, targets: [a, b], scene, camera, height: h, width: w };
    return { a, b, noise, marcher, quad, sphere, material, holder };
  }, [quality.tier]);

  useFrame(({ gl, camera, clock }) => {
    const p = progress.current;
    const { holder, marcher, material } = res;
    if (p.tile === 0) {
      p.time = clock.elapsedTime;
      p.night = state.night;
    }
    marcher.uniforms.uTime.value = p.time;
    marcher.uniforms.uNight.value = p.night;
    const back = holder.targets[1 - p.front];
    const previous = gl.getRenderTarget(), autoClear = gl.autoClear, shadows = gl.shadowMap.needsUpdate;
    gl.autoClear = false;
    gl.shadowMap.needsUpdate = false;
    const count = p.first ? TILES : 1;
    for (let n = 0; n < count; n++) {
      const x = Math.floor((holder.width * p.tile) / TILES);
      back.scissorTest = true;
      back.scissor.set(x, 0, Math.ceil(holder.width / TILES), holder.height);
      gl.setRenderTarget(back);
      gl.render(holder.scene, holder.camera);
      p.tile++;
    }
    gl.setRenderTarget(previous);
    gl.autoClear = autoClear;
    gl.shadowMap.needsUpdate = shadows;
    if (p.tile >= TILES) {
      p.tile = 0;
      p.first = false;
      p.front = 1 - p.front;
      material.uniforms.uSky.value = holder.targets[p.front].texture;
    }
    material.uniforms.uNight.value = state.night;
    dome.current?.position.copy(camera.position);
  });

  return <mesh ref={dome} geometry={res.sphere} material={res.material} frustumCulled={false} renderOrder={-1} dispose={null} />;
}

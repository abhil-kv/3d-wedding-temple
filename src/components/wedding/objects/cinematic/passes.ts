import * as THREE from "three";
import { FullScreenQuad, Pass } from "three/examples/jsm/postprocessing/Pass.js";

export interface LampSource { at: [number, number, number]; strength: number }
export interface HazeSource { at: [number, number, number]; radius: number }
/** What a world contributes to the lens effects. Intensities are read every frame. */
export interface CinematicFx {
  sun?: THREE.Vector3;
  lamps: () => LampSource[];
  haze: () => HazeSource[];
}

const MAX_SOURCES = 20;
const vertexShader = /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;
const shader = (fragmentShader: string, uniforms: Record<string, THREE.IUniform>, extra: THREE.ShaderMaterialParameters = {}) =>
  new THREE.ShaderMaterial({ vertexShader, fragmentShader, uniforms, depthTest: false, depthWrite: false, ...extra });

/** Renders the scene into its own multisampled target so later passes can read its depth safely. */
export class ScenePass extends Pass {
  readonly target: THREE.WebGLRenderTarget;
  private quad = new FullScreenQuad(shader(`uniform sampler2D t; varying vec2 vUv; void main(){ gl_FragColor = texture2D(t, vUv); }`, { t: { value: null } }));

  constructor(private scene: THREE.Scene, private camera: THREE.Camera, samples: number) {
    super();
    this.needsSwap = false;
    this.target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples });
    this.target.depthTexture = new THREE.DepthTexture(1, 1);
  }

  setSize(width: number, height: number) {
    this.target.setSize(width, height);
  }

  render(renderer: THREE.WebGLRenderer, _write: THREE.WebGLRenderTarget, read: THREE.WebGLRenderTarget) {
    renderer.setRenderTarget(this.target);
    renderer.clear();
    renderer.render(this.scene, this.camera);
    (this.quad.material as THREE.ShaderMaterial).uniforms.t.value = this.target.texture;
    renderer.setRenderTarget(read);
    this.quad.render(renderer);
  }

  dispose() {
    this.target.depthTexture?.dispose();
    this.target.dispose();
    this.quad.material.dispose();
    this.quad.dispose();
  }
}

/** Light in the air: in-scattering round each lamp, shafts from the low sun, and shimmer over the flames. */
export class AtmospherePass extends Pass {
  private half = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false });
  private quad = new FullScreenQuad();
  private scatter: THREE.ShaderMaterial;
  private composite: THREE.ShaderMaterial;
  private v = new THREE.Vector3();
  private forward = new THREE.Vector3();

  constructor(private camera: THREE.PerspectiveCamera, private depth: () => THREE.Texture | null, private fx: CinematicFx) {
    super();
    const vec4s = () => Array.from({ length: MAX_SOURCES }, () => new THREE.Vector4());
    this.scatter = shader(/* glsl */ `
      uniform sampler2D tDiffuse, tDepth;
      uniform mat4 invViewProj;
      uniform vec3 eye;
      uniform vec4 lamps[${MAX_SOURCES}];
      uniform vec2 sunUv;
      uniform float sunStrength;
      varying vec2 vUv;
      void main() {
        float depth = texture2D(tDepth, vUv).x;
        vec4 w = invViewProj * vec4(vUv * 2.0 - 1.0, depth * 2.0 - 1.0, 1.0);
        vec3 ray = w.xyz / w.w - eye;
        float dist = min(length(ray), 90.0);
        ray = normalize(ray);
        // Analytic integral of an inverse-square light along the view ray.
        float glow = 0.0;
        for (int i = 0; i < ${MAX_SOURCES}; i++) {
          if (lamps[i].w <= 0.0) continue;
          vec3 to = lamps[i].xyz - eye;
          float along = dot(to, ray);
          float h = sqrt(max(dot(to, to) - along * along, 0.0) + 0.12);
          glow += lamps[i].w * (atan((dist - along) / h) + atan(along / h)) / h * exp(-h * 0.55);
        }
        vec3 light = vec3(1.0, 0.5, 0.16) * glow * 0.011;
        // Shafts: march toward the sun, gathering bright sky that nothing hides.
        if (sunStrength > 0.001) {
          vec2 stride = (sunUv - vUv) / 36.0 * 0.92;
          vec2 at = vUv + stride * fract(52.98 * fract(dot(gl_FragCoord.xy, vec2(0.0671, 0.00584))));
          float decay = 1.0, gathered = 0.0;
          for (int i = 0; i < 36; i++) {
            if (at.x > 0.0 && at.x < 1.0 && at.y > 0.0 && at.y < 1.0) {
              float sky = step(0.99999, texture2D(tDepth, at).x);
              vec3 c = texture2D(tDiffuse, at).rgb;
              float near = exp(-length((at - sunUv) * vec2(1.6, 1.0)) * 4.6);
              gathered += sky * min(dot(c, vec3(0.3, 0.6, 0.1)), 2.0) * near * decay;
            }
            decay *= 0.955;
            at += stride;
          }
          light += vec3(1.0, 0.56, 0.24) * gathered * sunStrength * 0.038;
        }
        gl_FragColor = vec4(light, 1.0);
      }`, {
      tDiffuse: { value: null }, tDepth: { value: null }, invViewProj: { value: new THREE.Matrix4() }, eye: { value: new THREE.Vector3() },
      lamps: { value: vec4s() }, sunUv: { value: new THREE.Vector2() }, sunStrength: { value: 0 },
    });
    this.composite = shader(/* glsl */ `
      uniform sampler2D tDiffuse, tDepth, tLight;
      uniform vec4 haze[${MAX_SOURCES}]; // centre uv, radius in uv height, view distance
      uniform float time, aspect, near, far;
      varying vec2 vUv;
      float viewZ(vec2 uv) { float d = texture2D(tDepth, uv).x * 2.0 - 1.0; return 2.0 * near * far / (far + near - d * (far - near)); }
      void main() {
        vec2 bend = vec2(0.0);
        float z = viewZ(vUv);
        for (int i = 0; i < ${MAX_SOURCES}; i++) {
          if (haze[i].z <= 0.0) continue;
          // A rising column above the flame, three times as tall as it is wide.
          vec2 p = vec2((vUv.x - haze[i].x) * aspect, (vUv.y - haze[i].y) / 3.0) / haze[i].z;
          float k = max(1.0 - dot(p - vec2(0.0, 0.55), p - vec2(0.0, 0.55)), 0.0) * step(haze[i].w - 0.8, z);
          if (k <= 0.0) continue;
          vec2 q = vec2(p.x * 5.0, p.y * 14.0 - time * 7.0);
          bend += vec2(sin(q.y + sin(q.x + time * 3.1) * 1.7), sin(q.y * 1.3 + q.x * 2.0) * 0.5) * k * min(haze[i].z, 0.06) * 0.055;
        }
        gl_FragColor = vec4(texture2D(tDiffuse, vUv + bend).rgb + texture2D(tLight, vUv).rgb, 1.0);
      }`, {
      tDiffuse: { value: null }, tDepth: { value: null }, tLight: { value: this.half.texture }, haze: { value: vec4s() },
      time: { value: 0 }, aspect: { value: 1 }, near: { value: 0.3 }, far: { value: 900 },
    });
  }

  setSize(width: number, height: number) {
    this.half.setSize(Math.ceil(width / 2), Math.ceil(height / 2));
    this.composite.uniforms.aspect.value = width / height;
  }

  render(renderer: THREE.WebGLRenderer, write: THREE.WebGLRenderTarget, read: THREE.WebGLRenderTarget, delta: number) {
    const cam = this.camera, s = this.scatter.uniforms, c = this.composite.uniforms;
    s.tDiffuse.value = c.tDiffuse.value = read.texture;
    s.tDepth.value = c.tDepth.value = this.depth();
    s.invViewProj.value.multiplyMatrices(cam.matrixWorld, cam.projectionMatrixInverse);
    s.eye.value.copy(cam.position);
    const lamps = this.fx.lamps();
    (s.lamps.value as THREE.Vector4[]).forEach((v, i) => (lamps[i] ? v.set(...lamps[i].at, lamps[i].strength) : v.set(0, 0, 0, 0)));

    cam.getWorldDirection(this.forward);
    s.sunStrength.value = 0;
    if (this.fx.sun) {
      const facing = this.forward.dot(this.fx.sun);
      if (facing > 0.05) {
        this.v.copy(this.fx.sun).multiplyScalar(500).add(cam.position).project(cam);
        s.sunUv.value.set(this.v.x * 0.5 + 0.5, this.v.y * 0.5 + 0.5);
        s.sunStrength.value = THREE.MathUtils.smoothstep(facing, 0.05, 0.5);
      }
    }

    const haze = this.fx.haze();
    (c.haze.value as THREE.Vector4[]).forEach((v, i) => {
      v.set(0, 0, 0, 0);
      const h = haze[i];
      if (!h) return;
      this.v.set(...h.at).applyMatrix4(cam.matrixWorldInverse);
      const distance = -this.v.z;
      if (distance < 1 || distance > 70) return;
      this.v.applyMatrix4(cam.projectionMatrix);
      v.set(this.v.x * 0.5 + 0.5, this.v.y * 0.5 + 0.5, (h.radius * cam.projectionMatrix.elements[5] * 0.5) / distance, distance);
    });
    c.time.value += Math.min(delta, 0.05);
    c.near.value = cam.near;
    c.far.value = cam.far;

    this.quad.material = this.scatter;
    renderer.setRenderTarget(this.half);
    this.quad.render(renderer);
    this.quad.material = this.composite;
    renderer.setRenderTarget(this.renderToScreen ? null : write);
    this.quad.render(renderer);
  }

  dispose() {
    this.half.dispose();
    this.scatter.dispose();
    this.composite.dispose();
    this.quad.dispose();
  }
}

interface Tracked { model: THREE.Matrix4; instances?: THREE.DataTexture; fresh: boolean }

const BLUR_LAYER = 1;

/**
 * Motion blur in two parts. The camera's own movement is recovered from depth; objects that move by
 * themselves (marked `userData.motionBlur`) also write their velocity, per instance where instanced.
 */
export class MotionBlurPass extends Pass {
  private velocity = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType });
  private material: THREE.ShaderMaterial;
  private quad: FullScreenQuad;
  private previous = new THREE.Matrix4();
  private current = new THREE.Matrix4();
  private tracked = new Map<THREE.Mesh, Tracked>();
  private blank = new THREE.DataTexture(new Float32Array(16), 4, 1, THREE.RGBAFormat, THREE.FloatType);
  private clearColour = new THREE.Color();
  private frame = 0;

  constructor(private scene: THREE.Scene, private camera: THREE.PerspectiveCamera, private depth: () => THREE.Texture | null, samples: number) {
    super();
    this.material = new THREE.ShaderMaterial({
      side: THREE.DoubleSide,
      uniforms: { uPrevViewProj: { value: this.previous }, uPrevModel: { value: new THREE.Matrix4() }, uPrevInstances: { value: this.blank }, tDepth: { value: null }, size: { value: new THREE.Vector2(1, 1) } },
      vertexShader: /* glsl */ `
        uniform mat4 uPrevViewProj, uPrevModel;
        uniform sampler2D uPrevInstances;
        varying vec4 vNow, vThen;
        void main() {
          vec4 now = vec4(position, 1.0), then = now;
          #ifdef USE_INSTANCING
            now = instanceMatrix * now;
            mat4 before = mat4(texelFetch(uPrevInstances, ivec2(0, gl_InstanceID), 0), texelFetch(uPrevInstances, ivec2(1, gl_InstanceID), 0),
                               texelFetch(uPrevInstances, ivec2(2, gl_InstanceID), 0), texelFetch(uPrevInstances, ivec2(3, gl_InstanceID), 0));
            then = before * then;
          #endif
          vNow = projectionMatrix * viewMatrix * modelMatrix * now;
          vThen = uPrevViewProj * uPrevModel * then;
          gl_Position = vNow;
        }`,
      fragmentShader: /* glsl */ `
        uniform sampler2D tDepth;
        uniform vec2 size;
        varying vec4 vNow, vThen;
        void main() {
          if (gl_FragCoord.z > texture2D(tDepth, gl_FragCoord.xy / size).x + 0.0004) discard; // hidden behind scenery
          gl_FragColor = vec4((vNow.xy / vNow.w - vThen.xy / vThen.w) * 0.5, 0.0, 1.0);
        }`,
    });
    this.quad = new FullScreenQuad(shader(/* glsl */ `
      uniform sampler2D tDiffuse, tDepth, tVelocity;
      uniform mat4 invViewProj, prevViewProj;
      uniform float shutter;
      varying vec2 vUv;
      void main() {
        vec4 object = texture2D(tVelocity, vUv);
        vec2 v;
        if (object.a > 0.5) v = object.xy;
        else {
          vec4 w = invViewProj * vec4(vUv * 2.0 - 1.0, texture2D(tDepth, vUv).x * 2.0 - 1.0, 1.0);
          vec4 p = prevViewProj * vec4(w.xyz / w.w, 1.0);
          v = vUv - (p.xy / p.w * 0.5 + 0.5);
        }
        v *= shutter * step(length(v), 0.4); // a jump cut is not motion
        v *= min(1.0, 0.035 / max(length(v), 1e-5));
        vec4 centre = texture2D(tDiffuse, vUv);
        if (length(v) < 0.0006) { gl_FragColor = centre; return; }
        float jitter = fract(52.98 * fract(dot(gl_FragCoord.xy, vec2(0.0671, 0.00584)))) - 0.5;
        vec3 sum = vec3(0.0);
        for (int i = 0; i < SAMPLES; i++) sum += texture2D(tDiffuse, vUv + v * ((float(i) + jitter) / float(SAMPLES - 1) - 0.5)).rgb;
        gl_FragColor = vec4(sum / float(SAMPLES), centre.a);
      }`, {
      tDiffuse: { value: null }, tDepth: { value: null }, tVelocity: { value: this.velocity.texture },
      invViewProj: { value: new THREE.Matrix4() }, prevViewProj: { value: this.previous }, shutter: { value: 0 },
    }, { defines: { SAMPLES: samples } }));
  }

  setSize(width: number, height: number) {
    this.velocity.setSize(width, height);
    this.material.uniforms.size.value.set(width, height);
  }

  /** Finds newly mounted moving objects. */
  private collect() {
    this.scene.traverse((root) => {
      if (!root.userData.motionBlur) return;
      root.traverse((o) => {
        const mesh = o as THREE.Mesh;
        if (!mesh.isMesh || this.tracked.has(mesh)) return;
        const state: Tracked = { model: new THREE.Matrix4(), fresh: true };
        const instanced = mesh as THREE.InstancedMesh;
        if (instanced.isInstancedMesh) {
          const count = instanced.instanceMatrix.count;
          state.instances = new THREE.DataTexture(new Float32Array(count * 16), 4, count, THREE.RGBAFormat, THREE.FloatType);
        }
        mesh.layers.enable(BLUR_LAYER);
        mesh.onBeforeRender = (_r, _s, _c, _g, material) => {
          if (material !== this.material) return;
          this.material.uniforms.uPrevModel.value.copy(state.fresh ? mesh.matrixWorld : state.model);
          this.material.uniforms.uPrevInstances.value = state.instances ?? this.blank;
          this.material.uniformsNeedUpdate = true;
        };
        this.tracked.set(mesh, state);
      });
    });
  }

  private remember() {
    for (const [mesh, state] of this.tracked) {
      if (!mesh.parent) {
        state.instances?.dispose();
        this.tracked.delete(mesh);
        continue;
      }
      state.model.copy(mesh.matrixWorld);
      if (state.instances) {
        (state.instances.image.data as Float32Array).set((mesh as THREE.InstancedMesh).instanceMatrix.array);
        state.instances.needsUpdate = true;
      }
      state.fresh = false;
    }
  }

  render(renderer: THREE.WebGLRenderer, write: THREE.WebGLRenderTarget, read: THREE.WebGLRenderTarget, delta: number) {
    const cam = this.camera, scene = this.scene;
    if (this.frame++ % 30 === 0) this.collect();
    this.current.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
    if (this.frame === 1) this.previous.copy(this.current);

    // New instances have no history yet: seed it so they do not streak from the origin.
    for (const [mesh, state] of this.tracked) {
      if (state.fresh && state.instances) {
        (state.instances.image.data as Float32Array).set((mesh as THREE.InstancedMesh).instanceMatrix.array);
        state.instances.needsUpdate = true;
      }
    }
    const { background, overrideMaterial } = scene;
    const mask = cam.layers.mask, alpha = renderer.getClearAlpha();
    renderer.getClearColor(this.clearColour);
    this.material.uniforms.tDepth.value = this.depth();
    scene.background = null;
    scene.overrideMaterial = this.material;
    cam.layers.set(BLUR_LAYER);
    renderer.setRenderTarget(this.velocity);
    renderer.setClearColor(0x000000, 0);
    renderer.clear();
    renderer.render(scene, cam);
    cam.layers.mask = mask;
    scene.background = background;
    scene.overrideMaterial = overrideMaterial;
    renderer.setClearColor(this.clearColour, alpha);

    const u = (this.quad.material as THREE.ShaderMaterial).uniforms;
    u.tDiffuse.value = read.texture;
    u.tDepth.value = this.depth();
    u.invViewProj.value.multiplyMatrices(cam.matrixWorld, cam.projectionMatrixInverse);
    // Same shutter length whatever the frame rate, so slow devices do not smear.
    u.shutter.value = 0.6 * Math.min(1, 1 / 60 / Math.max(delta, 1e-3));
    renderer.setRenderTarget(this.renderToScreen ? null : write);
    this.quad.render(renderer);

    this.previous.copy(this.current);
    this.remember();
  }

  dispose() {
    for (const state of this.tracked.values()) state.instances?.dispose();
    this.tracked.clear();
    this.velocity.dispose();
    this.blank.dispose();
    this.material.dispose();
    this.quad.material.dispose();
    this.quad.dispose();
  }
}

import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { useGeometries } from "./useDisposable";
import { cardLayout, drawCardArt } from "../utils/cardArt";
import { glowTexture, sealTexture } from "../utils/textures";
import { clamp01, smooth } from "../utils/animationUtils";
import { useWorld } from "../WorldContext";

const W = 1.3, H = 0.96; // envelope size in its own units

function polygon(points: [number, number][]) {
  return new THREE.ShapeGeometry(new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y))));
}

/**
 * Rises from the sacred fire, breaks its seal, and releases the card, which then flies to the
 * exact screen rectangle of the DOM card. Every pose derives from scroll, so it rewinds cleanly.
 */
export function Envelope() {
  const { state, config, template } = useWorld();
  const source = useMemo(() => new THREE.Vector3(...template.emergeFrom), [template]);
  const size = useThree((s) => s.size);
  const layout = cardLayout(size.width, size.height);
  const group = useRef<THREE.Group>(null);
  const body = useRef<THREE.Group>(null);
  const flap = useRef<THREE.Group>(null);
  const seal = useRef<THREE.Mesh>(null);
  const card = useRef<THREE.Mesh>(null);
  const halo = useRef<THREE.Sprite>(null);

  const geo = useGeometries(() => {
    const paper = (color: string) => new THREE.MeshStandardMaterial({ color, roughness: 0.72, side: THREE.DoubleSide, emissive: color, emissiveIntensity: 0.22 });
    const foil = new THREE.LineBasicMaterial({ color: "#e8c878" });
    const pocket = polygon([[-W / 2, H / 2], [0, -0.04], [W / 2, H / 2], [W / 2, -H / 2], [-W / 2, -H / 2]]);
    const flapShape = polygon([[-W / 2, 0], [0, -H * 0.6], [W / 2, 0]]);
    const map = glowTexture();
    return {
      back: new THREE.PlaneGeometry(W, H),
      pocket,
      flap: flapShape,
      pocketEdges: new THREE.EdgesGeometry(pocket),
      flapEdges: new THREE.EdgesGeometry(flapShape),
      disc: new THREE.CircleGeometry(0.13, 40),
      plane: new THREE.PlaneGeometry(1, 1),
      lining: paper("#d9bd86"),
      front: paper(config.theme.primaryColor),
      flapPaper: paper("#6d1a2c"),
      foil,
      glow: new THREE.SpriteMaterial({ map, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }),
      glowMap: map,
    };
  }, [config.theme.primaryColor]);

  const sealAssets = useGeometries(() => {
    const initials = `${config.couple.partnerOne[0]}&${config.couple.partnerTwo[0]}`;
    const map = sealTexture(initials, "#a8862f");
    return { map, material: new THREE.MeshBasicMaterial({ map, transparent: true }) };
  }, [config.couple.partnerOne, config.couple.partnerTwo]);

  const cardAssets = useGeometries(() => {
    const map = new THREE.CanvasTexture(drawCardArt(layout.aspect));
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 8;
    return { map, material: new THREE.MeshBasicMaterial({ map, color: "#d9d4cc", side: THREE.DoubleSide, fog: false, transparent: true }) };
  }, [layout.aspect]);

  const tmp = useMemo(() => ({ stage: new THREE.Vector3(), forward: new THREE.Vector3(), a: new THREE.Vector3(), b: new THREE.Vector3(), q: new THREE.Quaternion(), qb: new THREE.Quaternion() }), []);

  useEffect(() => {
    if (group.current) group.current.visible = false;
    if (card.current) card.current.visible = false;
  }, []);

  useFrame(({ camera, clock }) => {
    const g = group.current, c = card.current;
    if (!g || !c || !body.current || !flap.current || !seal.current || !halo.current) return;
    const rise = smooth(state.rise);
    g.visible = state.rise > 0.001 && state.cardSwap < 0.999;
    c.visible = g.visible;
    if (!g.visible) return;

    const cam = camera as THREE.PerspectiveCamera;
    const DIST = 3.6;
    const viewH = 2 * DIST * Math.tan(THREE.MathUtils.degToRad(cam.fov / 2));
    const viewW = viewH * cam.aspect;
    const scale = Math.min((viewW * 0.76) / W, (viewH * 0.46) / H);
    cam.getWorldDirection(tmp.forward);
    // Resting place: in front of the camera, a little low so the open flap has headroom.
    tmp.stage.copy(cam.position).addScaledVector(tmp.forward, DIST);
    tmp.stage.y -= viewH * 0.13;

    const float = Math.sin(clock.elapsedTime * 1.3) * 0.025 * (1 - state.cardFit);
    g.position.lerpVectors(source, tmp.stage, rise);
    g.position.y += Math.sin(Math.PI * rise) * 0.55 + float;
    g.quaternion.copy(cam.quaternion);
    g.rotateY((1 - rise) * Math.PI * 4); // two turns as it leaves the flames
    g.rotateZ(Math.sin(Math.PI * rise) * 0.18);
    g.scale.setScalar(Math.max(0.001, scale * (0.08 + 0.92 * rise)));

    const open = smooth(state.open);
    seal.current.scale.setScalar(1 + clamp01(state.open * 4) * 0.5);
    seal.current.visible = state.open < 0.22;
    flap.current.rotation.x = -Math.PI * 1.006 * smooth((state.open - 0.18) / 0.82);
    flap.current.position.z = THREE.MathUtils.lerp(0.045, -0.012, open); // ends up behind the card

    // The envelope drifts down and away as the card takes over.
    const leave = smooth(state.cardFit);
    body.current.position.y = -smooth(state.cardOut) * 0.12 - leave * 2.6;

    // Card: inside the pocket → lifted out → fitted to the screen.
    const out = smooth(state.cardOut);
    const inH = Math.min(H * 0.9, (W * 0.9) / layout.aspect);
    const h0 = inH * (1 + out * 0.14);
    tmp.a.set(0, -0.01 + out * H * 0.7, 0.012 + smooth((state.cardOut - 0.75) / 0.25) * 0.1);
    g.updateMatrixWorld();
    g.localToWorld(tmp.a);
    const worldH0 = h0 * g.scale.x;

    const fill = layout.height / size.height;
    tmp.b.copy(cam.position).addScaledVector(tmp.forward, DIST * 0.8);
    const worldH1 = viewH * 0.8 * fill;

    const fit = smooth(state.cardFit);
    c.position.lerpVectors(tmp.a, tmp.b, fit);
    c.quaternion.copy(g.quaternion);
    if (fit > 0) c.quaternion.slerp(cam.quaternion, fit);
    const hNow = THREE.MathUtils.lerp(worldH0, worldH1, fit);
    c.scale.set(hNow * layout.aspect, hNow, 1);
    cardAssets.material.opacity = 1 - state.cardSwap;

    halo.current.position.copy(g.position).addScaledVector(tmp.forward, 0.35);
    halo.current.scale.setScalar(scale * (2.2 + state.flare * 2));
    geo.glow.opacity = 0.55 * Math.sin(Math.PI * clamp01(state.rise)) + state.flare * 0.4;
  });

  return (
    <>
      <sprite ref={halo} material={geo.glow} dispose={null} />
      <group ref={group} userData={{ motionBlur: true }}>
        <group ref={body}>
          <mesh geometry={geo.back} material={geo.lining} dispose={null} />
          <mesh geometry={geo.pocket} material={geo.front} position-z={0.03} dispose={null} />
          <lineSegments geometry={geo.pocketEdges} material={geo.foil} position-z={0.033} dispose={null} />
          <group ref={flap} position={[0, H / 2, 0.045]}>
            <mesh geometry={geo.flap} material={geo.flapPaper} dispose={null} />
            <lineSegments geometry={geo.flapEdges} material={geo.foil} position-z={0.003} dispose={null} />
          </group>
          <mesh ref={seal} geometry={geo.disc} material={sealAssets.material} position={[0, H / 2 - H * 0.55, 0.062]} dispose={null} />
        </group>
      </group>
      <mesh ref={card} userData={{ motionBlur: true }} geometry={geo.plane} material={cardAssets.material} dispose={null} />
    </>
  );
}

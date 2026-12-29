import { Component, Suspense, type ReactNode } from "react";
import { useFrame } from "@react-three/fiber";
import { Clone } from "@react-three/drei";
import { useModel } from "../utils/assetLoader";
import { useWorld } from "../WorldContext";
import { MAX_DOOR_ANGLE } from "./PalaceDoors";

class AssetBoundary extends Component<{ url: string; fallback: ReactNode; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(error: Error) {
    console.warn(`Model ${this.props.url} failed to load; using the procedural stand-in.`, error.message);
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

function Model({ url }: { url: string }) {
  const { scene } = useModel(url);
  return <Clone object={scene} />;
}

/** Door GLBs must contain nodes "DoorLeft" and "DoorRight" whose origins sit on the hinges. */
function DoorModel({ url }: { url: string }) {
  const { scene } = useModel(url);
  const { state } = useWorld();
  useFrame(() => {
    const left = scene.getObjectByName("DoorLeft"), right = scene.getObjectByName("DoorRight");
    if (left) left.rotation.y = -state.doorOpen * MAX_DOOR_ANGLE;
    if (right) right.rotation.y = state.doorOpen * MAX_DOOR_ANGLE;
  });
  return <primitive object={scene} />;
}

/** Shows the procedural model until (or unless) a GLB loads. */
export function ModelSlot({ url, doors, children }: { url?: string; doors?: boolean; children: ReactNode }) {
  if (!url) return children;
  return (
    <AssetBoundary url={url} fallback={children}>
      <Suspense fallback={children}>{doors ? <DoorModel url={url} /> : <Model url={url} />}</Suspense>
    </AssetBoundary>
  );
}

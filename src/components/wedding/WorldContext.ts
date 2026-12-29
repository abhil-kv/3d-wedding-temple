import { createContext, useContext } from "react";
import type { SceneState } from "./animations/sceneState";
import type { TemplateConfig, WeddingInvitationConfig } from "./config/types";
import type { QualitySettings } from "./hooks/useDeviceQuality";

export interface World {
  state: SceneState;
  quality: QualitySettings;
  config: WeddingInvitationConfig;
  template: TemplateConfig;
}

export const WorldContext = createContext<World | null>(null);
export const useWorld = () => useContext(WorldContext)!;

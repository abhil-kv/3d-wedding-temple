import type { ComponentType } from "react";
import type { TemplateConfig } from "./types";
import { royalPalaceConfig } from "./royalPalaceConfig";
import { keralaTempleConfig } from "./keralaTempleConfig";
import RoyalPalaceWorld from "../scenes/RoyalPalaceWorld";
import KeralaTempleWorld from "../temple/KeralaTempleWorld";

export interface Template { config: TemplateConfig; World: ComponentType }

/** To add a theme: write a TemplateConfig and a World component, then register them here. */
const templates: Record<string, Template> = {
  [royalPalaceConfig.id]: { config: royalPalaceConfig, World: RoyalPalaceWorld },
  [keralaTempleConfig.id]: { config: keralaTempleConfig, World: KeralaTempleWorld },
};

export const getTemplate = (id: string): Template => templates[id] ?? templates[royalPalaceConfig.id];

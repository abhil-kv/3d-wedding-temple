import type { TemplateConfig } from "./types";
import { keralaTempleCamera } from "../camera/CameraKeyframes";
import { royalPalaceConfig } from "./royalPalaceConfig";

export const keralaTempleConfig: TemplateConfig = {
  id: "kerala-temple",
  emergeFrom: [0, 2.75, -50.6],
  scrollLength: royalPalaceConfig.scrollLength,
  stages: royalPalaceConfig.stages,
  captions: { approach: "Where every lamp carries a blessing", mandap: "Before the sacred lamp" },
  camera: keralaTempleCamera,
  models: {},
  environmentHdr: "/environments/sunset.exr",
};

import type { TemplateConfig } from "./types";
import { royalPalaceCamera } from "../camera/CameraKeyframes";

export const royalPalaceConfig: TemplateConfig = {
  id: "royal-palace",
  emergeFrom: [0, 2, -50.6],
  scrollLength: 13,
  stages: {
    introOut: [3, 7],
    approachCaption: [9, 15],
    doors: [17, 26],
    petals: [23, 34],
    names: [29, 37],
    mandapCaption: [43, 50],
    rise: [57, 66],
    open: [66, 71],
    cardOut: [71, 77],
    cardFit: [77, 85],
    reveal: [86, 98],
  },
  captions: { approach: "Where every doorway holds a blessing", mandap: "Beneath the sacred mandap" },
  camera: royalPalaceCamera,
  models: {},
  environmentHdr: "/environments/sunset.exr",
};

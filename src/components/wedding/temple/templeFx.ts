import type { CinematicFx, HazeSource, LampSource } from "../objects/cinematic/passes";
import type { SceneState } from "../animations/sceneState";
import { SUN_DIRECTION } from "./foliage";

const PATH_LAMPS = [20, 29, 38, 47, 56, 65].flatMap((z) => [-5.35, 5.35].map((x) => [x, 2.05, z] as [number, number, number]));

/** Where the temple's light hangs in the air and where hot air rises. */
export function templeFx(state: SceneState): CinematicFx {
  const towers = [-6.6, 6.6];
  return {
    sun: SUN_DIRECTION,
    lamps: () => {
      const dusk = 0.6 + state.night * 0.8;
      const sacred = state.mandapGlow * (0.7 + state.flare * 1.6);
      const list: LampSource[] = towers.flatMap((x) => [3, 5.6].map((y) => ({ at: [x, y, 10.5] as [number, number, number], strength: 0.85 * dusk })));
      list.push({ at: [0, 3, -50.4], strength: 1.2 * sacred }, { at: [0, 5, -49], strength: 0.5 * sacred });
      list.push({ at: [0, 2.8, -63.8], strength: 0.8 * dusk }, { at: [0, 3.4, -1], strength: state.doorLight * 2.2 });
      for (const at of PATH_LAMPS) list.push({ at, strength: 0.3 * dusk });
      return list;
    },
    haze: () => {
      const list: HazeSource[] = towers.map((x) => ({ at: [x, 7.5, 10.5] as [number, number, number], radius: 0.36 }));
      list.push({ at: [0, 3.55, -50.6], radius: 0.36 + state.flare * 1.1 });
      for (const x of [-2.6, 2.6]) list.push({ at: [x, 2.35, -49.4], radius: 0.28 });
      for (const at of PATH_LAMPS.slice(0, 12)) list.push({ at: [at[0], at[1] + 0.25, at[2]], radius: 0.22 });
      return list;
    },
  };
}

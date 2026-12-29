/** Mutable values written by GSAP and read by Three.js each frame. Never React state. */
export interface SceneState {
  progress: number;
  doorOpen: number;
  doorLight: number;
  burst: number;
  night: number;
  mandapGlow: number;
  petals: number;
  gold: number;
  flare: number; // the sacred fire surging
  rise: number; // envelope leaving the fire
  open: number; // seal and flap
  cardOut: number; // card sliding from the envelope
  cardFit: number; // card flying to fill the screen
  cardSwap: number; // 3D card handing over to the DOM card
}

export const createSceneState = (): SceneState => ({
  progress: 0, doorOpen: 0, doorLight: 0.12, burst: 0, night: 0, mandapGlow: 0.25, petals: 0.15, gold: 0.45,
  flare: 0, rise: 0, open: 0, cardOut: 0, cardFit: 0, cardSwap: 0,
});

import { useGLTF } from "@react-three/drei";

/** Draco decoders are served locally; Meshopt is enabled by the third argument. */
export const useModel = (url: string) => useGLTF(url, "/draco/", true);

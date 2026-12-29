import next from "eslint-config-next/core-web-vitals";
import ts from "eslint-config-next/typescript";

const config = [
  ...next,
  ...ts,
  { ignores: [".next/**", "public/**", "next-env.d.ts"] },
  {
    // R3F animates by mutating Three.js objects inside useFrame, outside React's render cycle.
    files: ["src/components/wedding/**/*.tsx"],
    rules: { "react-hooks/immutability": "off" },
  },
];
export default config;

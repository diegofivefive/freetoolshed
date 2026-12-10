import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // Standalone HTML simulators; built into public/embeds by scripts/build-sims.mjs.
    "src/app/tools/*/_sim/**",
    "src/app/simulators/*/_sim/**",
    "src/app/adventures/*/_sim/**",
  ]),
]);

export default eslintConfig;

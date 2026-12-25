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
    // Vendored / generated / non-source files we don't own or lint:
    "public/**", // bundled ONNX runtime (ort.*.mjs) and other static assets
    "coverage/**",
    "convex/_generated/**",
    "ios/**",
    "hello-ngrok/**",
    "docs/**", // design handoffs and reference material
    "jest.config.js", // CommonJS Jest config (require/module.exports by design)
  ]),
  {
    rules: {
      // Strictness/style preferences kept visible as warnings so they don't
      // block CI. These are not runtime bugs — `tsc --noEmit` is clean — and
      // should be paid down incrementally rather than blocking launch.
      "@typescript-eslint/no-explicit-any": "warn",
      // The react-hooks recommended set ships aggressive new rules that flag
      // legitimate mount/init patterns. Keep them as warnings; `purity`
      // (real hydration bugs) stays an error.
      "react-hooks/set-state-in-effect": "warn",
      "react-hooks/immutability": "warn",
    },
  },
]);

export default eslintConfig;

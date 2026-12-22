import jsxA11y from "eslint-plugin-jsx-a11y";
import tseslint from "typescript-eslint";

export default tseslint.config({ ignores: ["dist"] }, tseslint.configs.recommended, {
  files: ["src/**/*.tsx"],
  ...jsxA11y.flatConfigs.recommended,
});

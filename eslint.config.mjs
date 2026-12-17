import nextPlugin from "@next/eslint-plugin-next";

const config = [
  { ignores: [".next/**", "coverage/**"] },
  {
    ...nextPlugin.configs.recommended,
    languageOptions: { parserOptions: { ecmaFeatures: { jsx: true } } },
  },
  {
    files: ["jest.setup.js"],
    rules: { "@next/next/no-img-element": "off" },
  },
];

export default config;

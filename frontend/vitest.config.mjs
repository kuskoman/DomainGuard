import { configDefaults, defineConfig } from "vitest/config";
import viteConfig from "./vite.config.mjs";

export default defineConfig({
  ...viteConfig,
  test: {
    globals: true,
    environment: "jsdom",
    exclude: [...configDefaults.exclude, "tests/**"],
  },
});

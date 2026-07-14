import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

function publicAssetBasePlugin() {
  let normalizedBase = "/";

  function withBase(assetRoot) {
    return `${normalizedBase}${assetRoot}/`;
  }

  return {
    name: "qq-agent-public-asset-base",
    configResolved(config) {
      normalizedBase = config.base || "/";
      if (!normalizedBase.endsWith("/")) {
        normalizedBase += "/";
      }
    },
    transform(code, id) {
      if (!id.includes("/src/") || !/\.(css|jsx?|tsx?)$/.test(id)) {
        return null;
      }

      const nextCode = code
        .replace(/(["'`])\/(figma-assets|pets)\//g, (_match, quote, assetRoot) => {
          return `${quote}${withBase(assetRoot)}`;
        })
        .replace(/url\(\s*(["']?)\/(figma-assets|pets)\//g, (_match, quote, assetRoot) => {
          return `url(${quote}${withBase(assetRoot)}`;
        });

      if (nextCode === code) {
        return null;
      }

      return {
        code: nextCode,
        map: null,
      };
    },
  };
}

export default defineConfig({
  plugins: [publicAssetBasePlugin(), react(), tailwindcss()],
  server: {
    port: 5173,
  },
  preview: {
    port: 4173,
  },
});

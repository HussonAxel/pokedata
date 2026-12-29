import tailwindcss from "@tailwindcss/vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import viteReact from "@vitejs/plugin-react";
import { nitro } from "nitro/vite";
import { fileURLToPath } from "node:url";
import { defineConfig, type Plugin } from "vite-plus";

/**
 * En développement, Nitro prend toute requête d'image pour un fichier statique et répond
 * 404 sans consulter les routes. Les illustrations réduites et les planches du Foyer sont
 * servies par le site : on les lui présente comme des pages. Sans objet en production.
 */
const SERVED_IMAGES = ["/api/illustrations/", "/api/foyer/sprites/"];

const servedImages: Plugin = {
  name: "pokedata:served-images",
  apply: "serve",
  configureServer(server) {
    server.middlewares.use((request, _response, next) => {
      if (SERVED_IMAGES.some((prefix) => request.url?.startsWith(prefix))) {
        request.headers["sec-fetch-dest"] = "document";
      }
      next();
    });
  },
};

export default defineConfig({
  server: {
    port: 3001,
  },
  resolve: {
    tsconfigPaths: true,
    alias: [
      // Voir src/lib/use-sync-external-store-shim.ts.
      {
        find: /^use-sync-external-store\/shim$/,
        replacement: fileURLToPath(
          new URL("./src/lib/use-sync-external-store-shim.ts", import.meta.url),
        ),
      },
    ],
  },
  plugins: [
    servedImages,
    tailwindcss(),
    tanstackStart(),
    nitro({ preset: "node-server" }),
    viteReact(),
  ],
});

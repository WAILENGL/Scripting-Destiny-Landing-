import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import tsconfigPaths from "vite-tsconfig-paths";
import { TanStackRouterVite } from "@tanstack/router-plugin/vite";
import { PAGE_PATHS, pageHtml, sitemapXml } from "./src/seo/pages";

/** Writes a real file for every address in src/seo/pages.ts (GitHub Pages serves /shop from shop.html), and the sitemap. */
function staticPages(): Plugin {
  let outDir = "dist";
  return {
    name: "static-pages",
    apply: "build",
    configResolved(config) {
      outDir = path.resolve(config.root, config.build.outDir);
    },
    closeBundle() {
      const template = readFileSync(path.join(outDir, "index.html"), "utf8");
      const write = (file: string, content: string) => {
        mkdirSync(path.dirname(path.join(outDir, file)), { recursive: true });
        writeFileSync(path.join(outDir, file), content);
      };
      for (const page of PAGE_PATHS) write(page === "/" ? "index.html" : `${page.slice(1)}.html`, pageHtml(template, page));
      write("shop/index.html", pageHtml(template, "/shop")); // shop/ is also a folder, so /shop/ needs its own file
      write("sitemap.xml", sitemapXml());
    },
  };
}

export default defineConfig({
  base: "/",
  plugins: [
    TanStackRouterVite({ target: "react", autoCodeSplitting: true }),
    react(),
    tailwindcss(),
    tsconfigPaths(),
    staticPages(),
  ],
  server: {
    port: 3000,
    host: "0.0.0.0",
    allowedHosts: true,
    hmr: process.env["DISABLE_HMR"] !== "true",
  },
  build: {
    outDir: "dist",
    emptyOutDir: true,
  },
});

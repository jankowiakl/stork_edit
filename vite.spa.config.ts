import path from "node:path";
import { defineConfig } from "vite";
import viteReact from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

const spa = path.resolve(__dirname, "src/lib/spa");
const src = path.resolve(__dirname, "src");

export default defineConfig({
  base: "/stork_edit/",
  plugins: [viteReact(), tailwindcss()],
  resolve: {
    alias: [
      { find: "@/lib/server/catalog", replacement: path.join(spa, "catalog.ts") },
      { find: "@/lib/server/annotations", replacement: path.join(spa, "annotations.ts") },
      { find: "@/lib/server/table", replacement: path.join(spa, "table.ts") },
      { find: "@/lib/server/export", replacement: path.join(spa, "export.ts") },
      { find: "@/lib/server/admin", replacement: path.join(spa, "admin.ts") },
      { find: "@/lib/server/access", replacement: path.join(spa, "access.ts") },
      { find: "@/lib/auth/use-current-user", replacement: path.join(spa, "auth.ts") },
      { find: "@/lib/auth/client", replacement: path.join(spa, "auth-client.ts") },
      { find: "@/lib/auth/gates", replacement: path.join(spa, "gates.tsx") },
      { find: "@/lib/auth/provider", replacement: path.join(spa, "provider.tsx") },
      { find: "@/components/preview-host-bridge", replacement: path.join(spa, "empty.tsx") },
      { find: "@", replacement: src },
    ],
  },
  build: {
    outDir: "dist-pages",
    emptyOutDir: true,
    rollupOptions: {
      input: path.resolve(__dirname, "spa.html"),
    },
  },
});

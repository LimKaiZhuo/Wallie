import { defineConfig, type Plugin } from "vite";
import vinext from "vinext";
import { cloudflare } from "@cloudflare/vite-plugin";
import { cp, mkdir } from "node:fs/promises";

function sites(): Plugin {
  return {
    name: "sites",
    apply: "build",
    async closeBundle() {
      await mkdir("dist/.openai", { recursive: true });
      await cp(".openai/hosting.json", "dist/.openai/hosting.json");
      await cp("drizzle", "dist/drizzle", { recursive: true });
    },
  };
}
export default defineConfig({
  plugins: [
    vinext(),
    cloudflare({
      viteEnvironment: { name: "rsc", childEnvironments: ["ssr"] },
      config: {
        name: "wallie",
        main: "./worker/index.ts",
        compatibility_date: "2026-05-01",
        compatibility_flags: ["nodejs_compat"],
        d1_databases: [
          {
            binding: "DB",
            database_name: "local",
            database_id: "00000000-0000-4000-8000-000000000000",
          },
        ],
        assets: { binding: "ASSETS" },
      },
    }),
    sites(),
  ],
});

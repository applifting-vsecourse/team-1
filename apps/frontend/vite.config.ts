/// <reference types="vitest" />
import { sentryVitePlugin } from "@sentry/vite-plugin"
import tailwindcss from "@tailwindcss/vite"
import { TanStackRouterVite } from "@tanstack/router-plugin/vite"
import react from "@vitejs/plugin-react"
import { defineConfig, loadEnv } from "vite"
import { checker } from "vite-plugin-checker"
import svgr from "vite-plugin-svgr"

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "VITE_")

  return {
    plugins: [
      TanStackRouterVite({ target: "react", autoCodeSplitting: true }),
      react(),
      tailwindcss(),
      svgr(),
      checker({
        typescript: true,
        eslint: {
          useFlatConfig: true,
          lintCommand: 'eslint "./src/**/*.{ts,tsx,js,cjs,mjs}"',
        },
        overlay: { initialIsOpen: false },
      }),
      // Last, as Sentry asks. Only with SENTRY_AUTH_TOKEN (the deploy, #1141): it builds hidden
      // source maps, uploads them for the release and deletes them from the output.
      ...(process.env.SENTRY_AUTH_TOKEN
        ? [
            sentryVitePlugin({
              org: "togena",
              project: "togena-frontend",
              authToken: process.env.SENTRY_AUTH_TOKEN,
              release: { name: env.VITE_SENTRY_RELEASE },
              telemetry: false,
            }),
          ]
        : []),
    ],
    // Vite 8 resolves tsconfig `paths` (the `@/` alias) natively.
    resolve: { tsconfigPaths: true },
    server: {
      // VITE_PORT is set only in worktrees (`pnpm wt new`), so parallel
      // checkouts can run side by side; the backend's FRONTEND_URL matches it.
      port: Number(env.VITE_PORT || 3050),
      // Fail loudly instead of silently moving to 3001, which the backend's
      // CORS allow-list would then reject with an opaque browser error.
      strictPort: true,
      allowedHosts: env.VITE_ALLOWED_HOSTS ? env.VITE_ALLOWED_HOSTS.split(",") : [],
    },
    build: { outDir: "build" },
  }
})

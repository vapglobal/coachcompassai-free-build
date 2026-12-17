import { defineConfig, loadEnv, type Plugin } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";
import { componentTagger } from "lovable-tagger";
import { VitePWA } from "vite-plugin-pwa";
import { mcpPlugin } from "@lovable.dev/mcp-js/stacks/supabase/vite";
import { execSync } from "child_process";
import { readFileSync } from "fs";

const APP_VERSION: string = JSON.parse(readFileSync("package.json", "utf8")).version;
function buildSha(): string {
  const fromCi = process.env.VERCEL_GIT_COMMIT_SHA || process.env.GITHUB_SHA;
  if (fromCi) return fromCi.slice(0, 9);
  try {
    return execSync("git rev-parse --short=9 HEAD", { stdio: ["ignore", "pipe", "ignore"] }).toString().trim();
  } catch {
    return "unknown";
  }
}
const BUILD_SHA = buildSha();
const BUILD_TIME = new Date().toISOString();

// Safety net: if the build environment does not provide the backend env vars,
// fall back to the project's public (publishable) values so the app never ships blank.
const FALLBACK_ENV = {
  VITE_SUPABASE_URL: "https://symbuuyniyihesjuuojw.supabase.co",
  VITE_SUPABASE_PROJECT_ID: "symbuuyniyihesjuuojw",
  VITE_SUPABASE_PUBLISHABLE_KEY:
    "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InN5bWJ1dXluaXlpaGVzanV1b2p3Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3Njk4MTQyMzMsImV4cCI6MjA4NTM5MDIzM30.x43cr-kiVgXVMXXzDEdSiXa04ERJPt4W008ruk9e48Q",
};

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => {
  const env = { ...loadEnv(mode, process.cwd(), "VITE_"), ...process.env };
  const define = Object.fromEntries(
    Object.entries(FALLBACK_ENV)
      .filter(([key]) => !env[key])
      .map(([key, value]) => [`import.meta.env.${key}`, JSON.stringify(value)]),
  );

  return {
  define: {
    ...define,
    __APP_VERSION__: JSON.stringify(APP_VERSION),
    __BUILD_SHA__: JSON.stringify(BUILD_SHA),
  },
  server: {
    host: "::",
    port: 8080,
    hmr: {
      overlay: false,
    },
  },
  plugins: [
    react(),
    {
      // /version.json: what is really deployed, for people and for the release checks.
      name: "emit-version-json",
      generateBundle() {
        this.emitFile({
          type: "asset",
          fileName: "version.json",
          source: JSON.stringify({ app: "coachcompass", version: APP_VERSION, sha: BUILD_SHA, built_at: BUILD_TIME }, null, 2),
        });
      },
    } satisfies Plugin,
    mcpPlugin(),
    mode === "development" && componentTagger(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.ico', 'robots.txt'],
      manifest: {
        name: 'CoachCompass - Flag Football Coaching',
        short_name: 'CoachCompass',
        description: 'Comprehensive coaching platform for youth flag football teams',
        theme_color: '#361123',
        background_color: '#361123',
        display: 'standalone',
        orientation: 'any',
        start_url: '/',
        // Every icon here is derived from the one master (see brand-icons.manifest.json).
        icons: [
          { src: '/favicon.ico', sizes: '16x16 32x32 48x48 64x64', type: 'image/x-icon' },
          { src: '/brand/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: '/brand/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: '/brand/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }
        ]
      },
      workbox: {
        maximumFileSizeToCacheInBytes: 8 * 1024 * 1024,
        navigateFallback: '/index.html',
        navigateFallbackDenylist: [/^\/~oauth/, /^\/reset-password/, /^\/\.lovable\//],
        globPatterns: ['**/*.{js,css,html,ico,png,svg,woff2}'],
        // A new deploy must fully replace the previous one, otherwise returning
        // visitors can be served an old page that points at deleted files.
        cleanupOutdatedCaches: true,
        skipWaiting: true,
        clientsClaim: true,
        // Never cache team-scoped API or private media responses across
        // sign-outs, switched accounts, or revoked access.
        runtimeCaching: [],
      },
    }),
  ].filter(Boolean),
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  };
});

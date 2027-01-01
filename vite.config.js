import "./public/workspace-manifest.js";
import { defineConfig, loadEnv } from "vite";
import { resolve as resolvePath } from "node:path";
import react from "@vitejs/plugin-react";
import { localDevelopmentServer } from "./server/localDevelopmentServer.js";
import { studioVideoExportPlugin } from "./server/studioVideoExport.js";
import { studioMediaToolsPlugin } from "./server/studioMediaTools.js";
import { studioNativeVoicePlugin } from "./server/studioNativeVoice.js";
import { offlineBuildPlugin } from "./scripts/offline-build-plugin.js";
function configureManifest(server) {
  server.middlewares.use((req, res, next) => {
    const url = new URL(req.url, "http://localhost");
    const companyPath = /^\/(adm|vendedor)\/[a-zA-Z0-9_-]{1,150}\/?$/.exec(url.pathname);
    if (companyPath) { req.url = "/" + companyPath[1] + "/index.html" + url.search; return next(); }
    if (url.pathname !== "/workspace-manifest.webmanifest") return next();
    const origin = new URL((req.socket.encrypted ? "https://" : "http://") + (req.headers.host || "localhost")).origin;
    const manifest = globalThis.orbitaWorkspaceManifest(url.searchParams, origin);
    res.statusCode = manifest ? 200 : 400;
    res.setHeader("Content-Type", "application/manifest+json");
    res.setHeader("Cache-Control", "no-store");
    res.end(JSON.stringify(manifest || {}));
  });
}
export default defineConfig(({ mode }) => {
  const e2e = mode === "e2e";
  if (e2e && (process.env.VITE_DATA_ADAPTER !== "firebase" ||
    process.env.VITE_USE_EMULATORS !== "true" ||
    process.env.VITE_FIREBASE_PROJECT_ID !== "demo-orbita-e2e" ||
    process.env.VITE_FIREBASE_API_KEY !== "fake-e2e-key")) {
    throw new Error("Build E2E exige o projeto demo e Auth Emulator. Use npm run quality:e2e.");
  }
  const env = e2e ? {} : loadEnv(mode, process.cwd(), "");
  return {
    // Never load local/production dotenv files when building browser test fixtures.
    ...(mode === "e2e" ? { envDir: false } : {}),
    worker: { format: "es" },
    resolve: {
      alias: [{
        find: /^module$/,
        replacement: resolvePath(process.cwd(), "src/infrastructure/browserModuleShim.js"),
      }, ...(e2e ? [{
        find: /^\.\/googleSignIn\.js$/,
        replacement: resolvePath(process.cwd(), "tests/e2e/googleSignIn.mjs"),
      }] : [])],
    },
    optimizeDeps: {
      exclude: ["@sherpaw/speaker-identification", "@sherpaw/preloader"],
    },
    server: {
      // Mantém o HMR no mesmo endereço IPv4 usado pelo servidor local.
      host: "127.0.0.1",
      port: 5173,
      strictPort: true,
      hmr: { host: "127.0.0.1" },
    },
    plugins: [
      react(),
      {
        name: "orbita-company-manifest",
        configureServer: configureManifest,
        configurePreviewServer: configureManifest,
      },
      // These tests do not exercise the optional 3D storefront renderer.
      // Keep external requests blocked and omit this CDN script only in E2E.
      ...(e2e ? [{
        name: "orbita-e2e-local-html",
        transformIndexHtml: {
          order: "pre",
          handler(html) {
            return html.replace('<script type="module" src="https://unpkg.com/@google/model-viewer@4.4.0/dist/model-viewer.min.js"></script>', "");
          },
        },
      }] : []),
      ...(mode === "emulator" || mode === "local" ? [studioNativeVoicePlugin(),studioVideoExportPlugin(),studioMediaToolsPlugin()] : []),
      offlineBuildPlugin(),
      ...(mode === "e2e" ? [] : [localDevelopmentServer({
        instagramConfig: {
          appId: env.META_APP_ID,
          appSecret: env.META_APP_SECRET,
          version: env.META_GRAPH_VERSION,
          redirectUri: env.META_REDIRECT_URI,
        },
      })]),
    ],
    build: {
      // O SDK Firebase fica agrupado para evitar ciclos de inicialização;
      // o bundle atual tem ~664 kB sem gzip (cerca de 155 kB com gzip).
      chunkSizeWarningLimit: 700,
      rollupOptions: {
        input: {
          main: resolvePath(process.cwd(), "index.html"),
          adm: resolvePath(process.cwd(), "adm/index.html"),
          seller: resolvePath(process.cwd(), "vendedor/index.html"),
          mirror: resolvePath(process.cwd(), "mirror.html"),
        },
        output: {
          manualChunks(id) {
            // Mantém o SDK do Firebase e os pacotes internos no mesmo chunk.
            // Separá-los pode criar ciclos de inicialização no build de produção.
            if (
              id.includes("/node_modules/firebase/") ||
              id.includes("/node_modules/@firebase/")
            )
              return "firebase";
            if (
              id.includes("/node_modules/react/") ||
              id.includes("/node_modules/react-dom/") ||
              id.includes("/node_modules/scheduler/")
            )
              return "react";
          },
        },
      },
    },
  };
});



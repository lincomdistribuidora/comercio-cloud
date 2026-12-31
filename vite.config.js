import { defineConfig, loadEnv } from "vite";
import { resolve as resolvePath } from "node:path";
import react from "@vitejs/plugin-react";
import { localDevelopmentServer } from "./server/localDevelopmentServer.js";
import { studioVideoExportPlugin } from "./server/studioVideoExport.js";
import { studioMediaToolsPlugin } from "./server/studioMediaTools.js";
import { studioNativeVoicePlugin } from "./server/studioNativeVoice.js";
import { offlineBuildPlugin } from "./scripts/offline-build-plugin.js";
export default defineConfig(({ mode }) => {
  const env = mode === "e2e" ? {} : loadEnv(mode, process.cwd(), "");
  return {
    // Never load local/production dotenv files when building browser test fixtures.
    ...(mode === "e2e" ? { envDir: false } : {}),
    worker: { format: "es" },
    resolve: {
      alias: [{
        find: /^module$/,
        replacement: resolvePath(process.cwd(), "src/infrastructure/browserModuleShim.js"),
      }],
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



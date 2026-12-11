import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import { localDevelopmentServer } from "./server/localDevelopmentServer.js";
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  return {
    server: {
      // Mantém o HMR no mesmo endereço IPv4 usado pelo servidor local.
      host: "127.0.0.1",
      port: 5173,
      strictPort: true,
      hmr: { host: "127.0.0.1" },
    },
    plugins: [
      react(),
      localDevelopmentServer({
        instagramConfig: {
          appId: env.META_APP_ID,
          appSecret: env.META_APP_SECRET,
          version: env.META_GRAPH_VERSION,
          redirectUri: env.META_REDIRECT_URI,
        },
      }),
    ],
    build: {
      rollupOptions: {
        output: {
          manualChunks(id) {
            const moduleId = id;
            if (moduleId.includes("/node_modules/@firebase/firestore/") || moduleId.includes("/node_modules/firebase/firestore/")) return "firebase-firestore";
            if (moduleId.includes("/node_modules/@firebase/auth/") || moduleId.includes("/node_modules/firebase/auth/")) return "firebase-auth";
            if (moduleId.includes("/node_modules/@firebase/functions/") || moduleId.includes("/node_modules/firebase/functions/")) return "firebase-functions";
            if (moduleId.includes("/node_modules/@firebase/app/") || moduleId.includes("/node_modules/firebase/app/")) return "firebase-app";
            if (moduleId.includes("/node_modules/@firebase/")) return "firebase-core";
            if (moduleId.includes("/node_modules/react/") || moduleId.includes("/node_modules/react-dom/")) return "react";
          },
        },
      },
    },
  };
});

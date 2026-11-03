import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import { localDevelopmentServer } from "./server/localDevelopmentServer.js";
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  return {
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
          manualChunks: {
            firebase: [
              "firebase/app",
              "firebase/auth",
              "firebase/firestore",
              "firebase/functions",
            ],
            react: ["react", "react-dom"],
          },
        },
      },
    },
  };
});

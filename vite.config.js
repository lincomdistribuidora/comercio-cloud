import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import { localDevelopmentServer } from "./server/localDevelopmentServer.js";
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  return {
    server: {
      // Mantém o servidor e o HMR no mesmo endereço IPv4 local; evita divergência localhost/::1.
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

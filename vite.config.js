import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { localDevelopmentServer } from "./server/localDevelopmentServer.js";
export default defineConfig({
  plugins: [react(), localDevelopmentServer()],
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
});

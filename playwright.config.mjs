import { defineConfig, devices } from "@playwright/test";
import { emulatorOnly, project } from "./tests/e2e/fixture.mjs";
emulatorOnly();
const url = "http://127.0.0.1:4178";
export default defineConfig({
  testDir:"./tests/e2e",
  grep:process.env.ORBITA_E2E_WORKSPACE_ONLY==="1" ? /ADM e VENDAS/ : process.env.ORBITA_E2E_VOICE_ONLY==="1" ? /Órbit (móvel|DEV)/ : undefined,
  fullyParallel:false, workers:1, timeout:180000, expect:{timeout:20000},
  outputDir:"temp/e2e-results",
  reporter:[["list"],["html",{outputFolder:"temp/e2e-report",open:"never"}],["json",{outputFile:"temp/e2e-results.json"}]],
  use:{...devices["Desktop Chrome"],baseURL:url,locale:"pt-BR",serviceWorkers:"block",
    trace:"retain-on-failure", screenshot:"only-on-failure",
    ...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH ? {launchOptions:{executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH}} : {})},
  // Serve a prebuilt bundle rather than triggering on-demand Vite transforms on
  // the first browser visit (especially slow on Windows). The build uses only demo env.
  webServer:{ command:"npm run build -- --mode e2e --outDir temp/e2e-dist --emptyOutDir && npm run preview -- --mode e2e --outDir temp/e2e-dist --host 127.0.0.1 --port 4178 --strictPort",
    url,timeout:240000,reuseExistingServer:false,
    env:{ VITE_DATA_ADAPTER:"firebase",VITE_USE_EMULATORS:"true",VITE_ENABLE_OFFLINE_SHELL:"true",VITE_FIREBASE_PROJECT_ID:project,
      VITE_FIREBASE_API_KEY:"fake-e2e-key",VITE_FIREBASE_AUTH_DOMAIN:project+".firebaseapp.com",
      VITE_FIREBASE_STORAGE_BUCKET:project+".appspot.com",VITE_FIREBASE_APP_ID:"1:123:web:e2e",
      VITE_FIREBASE_MESSAGING_SENDER_ID:"123",VITE_FUNCTIONS_REGION:"southamerica-east1" } },
});

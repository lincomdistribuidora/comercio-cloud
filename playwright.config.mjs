import { defineConfig, devices } from "@playwright/test";
import { emulatorOnly, project } from "./tests/e2e/fixture.mjs";
emulatorOnly();
const url = "http://127.0.0.1:4178";
export default defineConfig({
  testDir:"./tests/e2e",
  fullyParallel:false, workers:1, timeout:120000, expect:{timeout:20000},
  outputDir:"temp/e2e-results",
  reporter:[["list"],["html",{outputFolder:"temp/e2e-report",open:"never"}],["json",{outputFile:"temp/e2e-results.json"}]],
  use:{...devices["Desktop Chrome"],baseURL:url,locale:"pt-BR",serviceWorkers:"block",
    trace:"retain-on-failure", screenshot:"only-on-failure",
    ...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH ? {launchOptions:{executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH}} : {})},
  // Catch production config mistakes: explicit demo env overrides any .env.
  webServer:{ command:"npm run dev -- --mode e2e --host 127.0.0.1 --port 4178 --strictPort",
    url,timeout:120000,reuseExistingServer:false,
    env:{ VITE_DATA_ADAPTER:"firebase",VITE_USE_EMULATORS:"true",VITE_FIREBASE_PROJECT_ID:project,
      VITE_FIREBASE_API_KEY:"fake-e2e-key",VITE_FIREBASE_AUTH_DOMAIN:project+".firebaseapp.com",
      VITE_FIREBASE_STORAGE_BUCKET:project+".appspot.com",VITE_FIREBASE_APP_ID:"1:123:web:e2e",
      VITE_FIREBASE_MESSAGING_SENDER_ID:"123",VITE_FUNCTIONS_REGION:"southamerica-east1" } },
});

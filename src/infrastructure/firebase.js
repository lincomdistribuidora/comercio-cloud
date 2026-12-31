import { isMirror } from "./mirrorSession.js";
import { isSellerAppPath } from "../domain/sellerApp.js";
import { initializeApp } from "firebase/app";
import { getAuth, connectAuthEmulator } from "firebase/auth";
import {
  getFirestore, initializeFirestore, persistentLocalCache,
  persistentMultipleTabManager, connectFirestoreEmulator,
} from "firebase/firestore";
import { getFunctions, connectFunctionsEmulator } from "firebase/functions";
import { getStorage, connectStorageEmulator } from "firebase/storage";
const env = import.meta.env;
export const isFirebase = !isMirror && env.VITE_DATA_ADAPTER === "firebase";
/** Inicializa apenas o modo escolhido; configuração ausente nunca vira demonstração silenciosamente. */
function configure() {
  if (!isFirebase) return {};
  if (!env.VITE_FIREBASE_API_KEY || !env.VITE_FIREBASE_PROJECT_ID)
    throw new Error("Preencha .env.local com a configuração do Firebase.");
  const app = initializeApp({
    apiKey: env.VITE_FIREBASE_API_KEY,
    authDomain: env.VITE_FIREBASE_AUTH_DOMAIN,
    projectId: env.VITE_FIREBASE_PROJECT_ID,
    storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET || `${env.VITE_FIREBASE_PROJECT_ID}.firebasestorage.app`,
    messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID,
    appId: env.VITE_FIREBASE_APP_ID,
  }, isSellerAppPath(window.location.pathname) ? "orbita-seller" : "[DEFAULT]");
  const auth = getAuth(app);
  let db;
  try {
    db = initializeFirestore(app, {
      localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
    });
  } catch {
    // Navegadores sem IndexedDB/cache persistente continuam usando Firestore online.
    db = getFirestore(app);
  }
  const functions = getFunctions(
      app,
      env.VITE_FUNCTIONS_REGION || "southamerica-east1",
    ),
    storage = getStorage(app);
  if (env.VITE_USE_EMULATORS === "true") {
    const emulatorHost = window.location.hostname === "localhost" ? "localhost" : "127.0.0.1";
    connectAuthEmulator(auth, `http://${emulatorHost}:9099`);
    connectFirestoreEmulator(db, emulatorHost, 8080);
    connectFunctionsEmulator(functions, emulatorHost, 5001);
    connectStorageEmulator(storage, emulatorHost, 9199);
  }
  return { auth, db, functions, storage };
}
export const firebase = configure();

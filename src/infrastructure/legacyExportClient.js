import { initializeApp, deleteApp } from "firebase/app";
import {
  initializeAuth,
  inMemoryPersistence,
  signInWithEmailAndPassword,
  signOut,
} from "firebase/auth";
import {
  initializeFirestore,
  memoryLocalCache,
  collection,
  query,
  orderBy,
  documentId,
  limit,
  startAfter,
  getDocsFromServer,
  terminate,
} from "firebase/firestore";
import {
  legacyExportConfig,
  collectLegacyExport,
  legacyDocument,
} from "../domain/legacyExport.js";
/** Aplicação Firebase nomeada e separada: sessão antiga só em memória, sem tocar a sessão local/nova. */
export function connectLegacyExporter() {
  const config = legacyExportConfig(import.meta.env, window.location.hostname),
    app = initializeApp(config, "orbita-legacy-export-" + crypto.randomUUID()),
    auth = initializeAuth(app, { persistence: inMemoryPersistence }),
    db = initializeFirestore(app, { localCache: memoryLocalCache() });
  let closed = false;
  return {
    async login(email, password) {
      const credential = await signInWithEmailAndPassword(
        auth,
        email.trim(),
        password,
      );
      return { uid: credential.user.uid, email: credential.user.email };
    },
    async export(options) {
      if (closed || !auth.currentUser)
        throw Error("Entre com o usuário do sistema antigo.");
      return collectLegacyExport(async (name, cursor) => {
        const constraints = [orderBy(documentId()), limit(500)];
        if (cursor) constraints.push(startAfter(cursor));
        const snap = await getDocsFromServer(
          query(collection(db, name), ...constraints),
        );
        return {
          rows: snap.docs.map((doc) => legacyDocument(doc.id, doc.data())),
          nextCursor: snap.size === 500 ? snap.docs.at(-1).id : null,
        };
      }, options);
    },
    async close() {
      if (closed) return;
      closed = true;
      try {
        await signOut(auth);
      } finally {
        await terminate(db);
        await deleteApp(app);
      }
    },
  };
}

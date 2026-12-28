import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { initializeApp, deleteApp } from "firebase/app";
import {
  getFirestore,
  connectFirestoreEmulator,
  doc,
  getDoc,
  setDoc,
  terminate,
} from "firebase/firestore";
const requireFunctions = createRequire(
  new URL("../functions/package.json", import.meta.url),
);
const enabled = !!process.env.FIRESTORE_EMULATOR_HOST;

test(
  "Firebase real emulado: criação, site, métricas, regras privadas e isolamento",
  { skip: !enabled },
  async () => {
    process.env.GCLOUD_PROJECT = "demo-orbita";
    // The v2 callable is invoked directly, without Secret Manager. Supply
    // test-only placeholders; the Meta responses below are mocked.
    process.env.META_APP_SECRET = "emulator-test-not-a-production-secret";
    process.env.INSTAGRAM_ENCRYPTION_KEY = Buffer.alloc(32, 9).toString("base64");
    const backend = await import("../functions/src/index.js");
    const adminDb = requireFunctions("firebase-admin/firestore").getFirestore();
    const auth = { uid: "emulator-owner", token: { name: "Dono" } };
    const run = (action, payload, tenantId, who = auth) =>
      backend.command.run({ auth: who, data: { action, payload, tenantId } });
    const tid = await run("onboard", { name: "Loja de teste" });
    await run(
      "settings",
      {
        name: "Loja de teste",
        sector: "distributor",
        currency: "BRL",
        salePolicy: "automatic",
        accountSlug: "teste",
        storeSlug: "primeira",
      },
      tid,
    );
    await run(
      "websiteSettings",
      { enabled: true, headline: "Conteúdo público" },
      tid,
    );
    const snapshot = await backend.workspace.run({
      auth,
      data: { tenantId: tid },
    });
    assert.equal(
      snapshot.subscription.storeAccess.path,
      "/teste/primeira/login",
    );
    const pub = await backend.publicStore.run({
      data: { path: "/teste/primeira/home" },
    });
    assert.equal(pub.site.headline, "Conteúdo público");
    assert.equal(pub.name, "Loja de teste");
    assert.doesNotMatch(JSON.stringify(pub), /ownerUid|emulator-owner|salary/);
    const report = await backend.tenantUsage.run({
      auth,
      data: { tenantId: tid },
    });
    assert.equal(report.totals.functionCalls, 5);
    assert.equal(report.actors.length, 2);
    assert.equal(report.totals.firestoreWrites > 10, true);
    await assert.rejects(
      backend.workspace.run({
        auth: { uid: "other", token: {} },
        data: { tenantId: tid },
      }),
      { code: "permission-denied" },
    );
    await assert.rejects(
      backend.instagramStatus.run({
        auth: { uid: "other", token: {} },
        data: { tenantId: tid },
      }),
      { code: "permission-denied" },
    );
    const second = await run("onboard", { name: "Segunda" });
    await assert.rejects(
      run(
        "settings",
        {
          name: "Segunda",
          sector: "distributor",
          currency: "BRL",
          salePolicy: "automatic",
          accountSlug: "teste",
          storeSlug: "primeira",
        },
        second,
      ),
    );
    await run(
      "settings",
      {
        name: "Loja de teste",
        sector: "distributor",
        currency: "BRL",
        salePolicy: "automatic",
        accountSlug: "teste",
        storeSlug: "nova",
      },
      tid,
    );
    assert.equal(
      await backend.publicStore.run({ data: { path: "/teste/primeira/home" } }),
      null,
    );
    assert.equal(
      (await backend.publicStore.run({ data: { path: "/teste/nova/home" } }))
        .name,
      "Loja de teste",
    );
    // Mesmo fluxo de conexão com transações reais; somente respostas Meta são simuladas.
    const { createInstagramService } =
      await import("../functions/src/instagram/service.js");
    const meta = createInstagramService({
      db: adminDb,
      config: {
        appId: "123",
        configId: "456",
        appSecret: "test-secret",
        encryptionKey: Buffer.alloc(32, 9).toString("base64"),
        version: "v26.0",
        redirectUri: "https://test.example/instagramOAuth/callback",
        appUrl: "https://orbita.example/",
      },
      verifyUser: async () => {},
      api: async (c, path) => {
        if (path === "oauth/access_token")
          return { access_token: "SECRET-SUAT" };
        if (path === "me") return { client_business_id: "100" };
        if (path === "me/assigned_instagram_accounts")
          return { data: [{ id: "123", username: "loja" }] };
        return {
          data: [
            {
              id: "22",
              media_type: "IMAGE",
              media_url: "https://scontent.cdninstagram.com/a.jpg",
              permalink: "https://www.instagram.com/p/a/",
              timestamp: new Date().toISOString(),
            },
          ],
        };
      },
    });
    const u = new URL((await meta.start(tid, auth.uid)).url),
      state = u.searchParams.get("state"),
      launch = await meta.launch(state, u.searchParams.get("ticket"));
    await meta.callback({ state, bind: launch.bind, code: "x" });
    await meta.select(tid, auth.uid, "123");
    await meta.preferences(tid, auth.uid, {
      publishPosts: true,
      autoPosts: true,
    });
    assert.equal((await meta.public(tid)).posts.length, 1);
    const privateRecord = (
      await adminDb.doc(`tenants/${tid}/private/instagram`).get()
    ).data();
    assert.doesNotMatch(JSON.stringify(privateRecord), /SECRET-SUAT/);
    await meta.disconnect(tid, auth.uid);
    assert.equal((await meta.public(tid)).posts.length, 0);
    await adminDb
      .doc(`tenants/${tid}/private/instagram`)
      .set({ connection: { token: "SECRET" } });
    await adminDb.doc("instagramOAuthStates/test").set({ token: "SECRET" });
    const [host, port] = process.env.FIRESTORE_EMULATOR_HOST.split(":");
    for (const uid of ["emulator-owner", "other", null]) {
      const app = initializeApp(
        { projectId: "demo-orbita", apiKey: "demo" },
        "rules-" + (uid || "anon"),
      );
      const db = getFirestore(app);
      connectFirestoreEmulator(
        db,
        host,
        Number(port),
        uid ? { mockUserToken: { sub: uid, user_id: uid } } : {},
      );
      try {
        for (const path of [
          `tenants/${tid}/private/instagram`,
          "instagramOAuthStates/test",
          `tenants/${tid}/usageMonths/${new Date().toISOString().slice(0, 7)}`,
        ]) {
          await assert.rejects(getDoc(doc(db, path)), {
            code: "permission-denied",
          });
          await assert.rejects(setDoc(doc(db, path), { token: "fake" }), {
            code: "permission-denied",
          });
        }
        if (uid === "emulator-owner")
          assert.equal(
            (await getDoc(doc(db, `tenants/${tid}`))).exists(),
            true,
          );
        else
          await assert.rejects(getDoc(doc(db, `tenants/${tid}`)), {
            code: "permission-denied",
          });
      } finally {
        await terminate(db);
        await deleteApp(app);
      }
    }
    await adminDb.terminate();
  },
);


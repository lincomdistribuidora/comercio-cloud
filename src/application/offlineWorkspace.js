import { syncStore } from "../infrastructure/syncStore.js";

export const OFFLINE_PAGES = {
  overview:["products","properties","sales"], website:[], recruitment:[], products:["products"],
  properties:["properties","employees"], stock:["products","movements"],
  purchases:["products","suppliers","movements","receipts"],
  reports:["properties","employees","products","sales","entries","movements","serviceVisits","appointments","receipts","customerLedger","employeeLedger"],
  sales:["sales","customers","products"], customers:["customers","customerLedger","sales"],
  services:["customers","serviceVisits","appointments","employees"], loyalty:["customers","loyaltyVisits"],
  suppliers:["suppliers"], team:["employees","audit"], vouchers:["employees","employeeLedger"],
  finance:["entries","suppliers"], menus:["menus","products"], backup:[], settings:[],
};
export const bundleKey = (uid, tenant) => `offline-workspace:${uid}:${tenant}`;
export async function readOfflinePage(uid, tenant, page) {
  const bundle = (await syncStore.get(bundleKey(uid,tenant)))?.value;
  if (!bundle || bundle.tenantId !== tenant || !(page in OFFLINE_PAGES)) return null;
  const rows = Object.fromEntries(OFFLINE_PAGES[page].filter(name => Array.isArray(bundle.data[name]))
    .map(name => [name, [...bundle.data[name]].sort((a,b) => String(b.createdAt || "").localeCompare(String(a.createdAt || ""))).slice(0, name === "sales" && page === "overview" ? 8 : undefined)]));
  return { ...rows, settings:bundle.settings, revision:bundle.revision, subscription:bundle.subscription,
    ...(page === "overview" ? { overview:bundle.overview } : {}) };
}
export async function offlinePreparationStatus(uid, tenant) {
  return (await syncStore.get(bundleKey(uid,tenant)))?.value || null;
}

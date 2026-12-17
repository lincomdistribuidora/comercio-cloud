import { firebaseMediaStore } from "../infrastructure/firebaseMediaStore.js";
import { syncPreferences } from "./deviceSync.js";

export async function warmWorkspaceMedia(tenant, uid, data) {
  if (!data || globalThis.navigator?.onLine === false) return;
  const prefs = await syncPreferences(uid,tenant);
  if (!prefs.cache && !prefs.folder) return;
  const targets = [];
  const add = (id, category, isPublic = false) => {
    if (typeof id === "string" && id) targets.push({ id, category, isPublic });
  };
  for (const product of data.products || []) add(product.imageId,"products");
  add(data.settings?.logoId,"logo",true);
  for (const menu of data.menus || []) {
    add(menu.coverImageId,"menus",true);
    for (const item of menu.items || []) add(item.imageId,"menus",true);
  }
  const unique = [...new Map(targets.map(item => [item.category + ":" + item.id,item])).values()];
  let failures = 0;
  for (let i = 0; i < unique.length; i += 4) {
    const results = await Promise.all(unique.slice(i,i+4).map(({ id, category, isPublic }) =>
      firebaseMediaStore.read(tenant,id,category,isPublic).catch(() => null)));
    failures += results.filter(value => !value).length;
  }
  return failures;
}

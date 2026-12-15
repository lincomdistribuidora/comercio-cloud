const profilePhotoByUid = new Map();
const PROFILE_PHOTO_EVENT = "orbita:profile-photo-updated";

export function readProfilePhoto(uid, fallback = "") {
  if (!uid) return fallback || "";
  return profilePhotoByUid.has(uid) ? profilePhotoByUid.get(uid) : fallback || "";
}

export function publishProfilePhoto(uid, url) {
  if (!uid) return;
  const nextUrl = String(url || "");
  profilePhotoByUid.set(uid, nextUrl);
  if (typeof globalThis.dispatchEvent === "function" && typeof CustomEvent === "function") {
    globalThis.dispatchEvent(new CustomEvent(PROFILE_PHOTO_EVENT, { detail: { uid, url: nextUrl } }));
  }
}

export function subscribeProfilePhoto(callback) {
  if (typeof globalThis.addEventListener !== "function") return () => {};
  const handler = (event) => callback(event.detail || {});
  globalThis.addEventListener(PROFILE_PHOTO_EVENT, handler);
  return () => globalThis.removeEventListener(PROFILE_PHOTO_EVENT, handler);
}

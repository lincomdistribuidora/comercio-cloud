import { firebase } from "../infrastructure/firebase";

const DEFAULT_PREFERENCES = {
  browserNotifications: false,
  soundsEnabled: false,
  sounds: { suggestion: true, success: true, error: true },
};
let lastSuggestionSoundAt = 0;
const soundFiles = {
  suggestion: "/sounds/orbita-suggestion.wav",
  success: "/sounds/orbita-success.wav",
  error: "/sounds/orbita-error.wav",
};

function preferenceKey(userId) {
  const uid = userId || firebase.auth?.currentUser?.uid || "anonymous";
  return `orbita:feedback-preferences:${uid}`;
}

export function getOrbitFeedbackPreferences(userId) {
  try {
    const saved = JSON.parse(localStorage.getItem(preferenceKey(userId)) || "{}");
    return { ...DEFAULT_PREFERENCES, ...saved, sounds: { ...DEFAULT_PREFERENCES.sounds, ...(saved.sounds || {}) } };
  } catch {
    return { ...DEFAULT_PREFERENCES, sounds: { ...DEFAULT_PREFERENCES.sounds } };
  }
}

export function saveOrbitFeedbackPreferences(next, userId) {
  const current = getOrbitFeedbackPreferences(userId);
  const value = { ...current, ...next, sounds: { ...current.sounds, ...(next.sounds || {}) } };
  try { localStorage.setItem(preferenceKey(userId), JSON.stringify(value)); } catch { /* Preferências continuam válidas nesta sessão. */ }
  return value;
}

export function playOrbitSound(kind, userId) {
  const preferences = getOrbitFeedbackPreferences(userId);
  if (!preferences.soundsEnabled || preferences.sounds?.[kind] === false) return;
  if (kind === "suggestion") {
    const now = Date.now();
    if (now - lastSuggestionSoundAt < 1400) return;
    lastSuggestionSoundAt = now;
  }
  const source = soundFiles[kind];
  if (!source || typeof Audio === "undefined") return;
  try {
    const audio = new Audio(source);
    audio.preload = "auto";
    audio.volume = 0.42;
    void audio.play().catch(() => {});
  } catch { /* Áudio é opcional e depende das permissões e políticas do navegador. */ }
}

export function announceOrbitFeedback(kind, message, { userId, title } = {}) {
  playOrbitSound(kind, userId);
  const preferences = getOrbitFeedbackPreferences(userId);
  if (!preferences.browserNotifications || typeof Notification === "undefined" || Notification.permission !== "granted" || document.visibilityState !== "hidden") return;
  try {
    const notification = new Notification(title || (kind === "error" ? "Órbita · Atenção" : "Órbita"), { body: String(message || ""), icon: "/orbita-icon-192.png", tag: `orbita-${kind}-${Date.now()}` });
    notification.onclick = () => { window.focus(); notification.close(); };
  } catch { /* A notificação do navegador é complementar ao aviso dentro do Órbita. */ }
}
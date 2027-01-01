export const FONT_SCALE_MIN = 25;
export const FONT_SCALE_MAX = 200;
export const FONT_SCALE_STEP = 5;
export const FONT_SCALE_DEFAULT = 100;
export const FONT_SCALE_STORAGE_KEY = "orbita-font-scale";

export function normalizeFontScale(value) {
  if (value === null || value === undefined || value === "") return FONT_SCALE_DEFAULT;
  const number = Number(value);
  if (!Number.isFinite(number)) return FONT_SCALE_DEFAULT;
  return Math.min(FONT_SCALE_MAX, Math.max(FONT_SCALE_MIN, Math.round(number / FONT_SCALE_STEP) * FONT_SCALE_STEP));
}

export function initialFontScale(storage) {
  try {
    return normalizeFontScale(storage?.getItem(FONT_SCALE_STORAGE_KEY) ?? storage?.getItem("orbita-partner-font-scale"));
  } catch {
    return FONT_SCALE_DEFAULT;
  }
}

export const shouldReflowFontScale = scale => normalizeFontScale(scale) >= 175;

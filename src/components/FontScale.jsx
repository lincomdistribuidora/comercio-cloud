import { createContext, useContext, useId, useLayoutEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Type, RotateCcw } from "lucide-react";
import { FONT_SCALE_DEFAULT, FONT_SCALE_MAX, FONT_SCALE_MIN, FONT_SCALE_STEP, FONT_SCALE_STORAGE_KEY, initialFontScale, normalizeFontScale, shouldReflowFontScale } from "../domain/fontScale.js";

const FontScaleContext = createContext(null);

/** One device preference, shared by public pages, the portal and all authenticated profiles. */
export function FontScaleProvider({ children }) {
  const [scale, setScale] = useState(() => {
    try { return initialFontScale(window.localStorage); }
    catch { return FONT_SCALE_DEFAULT; }
  });
  const preference = useMemo(() => ({scale, setScale: value => setScale(normalizeFontScale(value))}), [scale]);
  useLayoutEffect(() => {
    const root = document.documentElement;
    root.style.setProperty("--orbita-text-scale", String(scale / 100));
    root.toggleAttribute("data-orbita-text-reflow", shouldReflowFontScale(scale));
    try { localStorage.setItem(FONT_SCALE_STORAGE_KEY, String(scale)); }
    catch { /* Keep the current setting even if storage is unavailable. */ }
    return () => {
      root.style.removeProperty("--orbita-text-scale");
      root.removeAttribute("data-orbita-text-reflow");
    };
  }, [scale]);
  return <FontScaleContext.Provider value={preference}>{children}</FontScaleContext.Provider>;
}

export function FontScaleControl() {
  const { t } = useTranslation();
  const { scale, setScale } = useContext(FontScaleContext);
  const id = useId();
  return <div className="orbita-font-control">
    <div className="orbita-font-control-row">
      <label htmlFor={id}>{t("upgrade.fontSize")}</label>
      <output htmlFor={id} className="orbita-font-value">{scale}%</output>
    </div>
    <input id={id} type="range" min={FONT_SCALE_MIN} max={FONT_SCALE_MAX} step={FONT_SCALE_STEP}
      value={scale} aria-valuetext={scale + "%"} onChange={event => setScale(event.target.value)}/>
    <div className="orbita-font-control-row">
      <span>{FONT_SCALE_MIN}%</span>
      <button type="button" className="orbita-font-reset" onClick={() => setScale(FONT_SCALE_DEFAULT)}
        title={t("upgrade.resetFont")} aria-label={t("upgrade.resetFont")}><RotateCcw size={13} aria-hidden="true"/> 100%</button>
      <span>{FONT_SCALE_MAX}%</span>
    </div>
  </div>;
}

/** Always reachable, even with the sidebar closed, outside a signed-in session or at the maximum font scale. */
export function FontScaleQuickAccess() {
  const { t } = useTranslation();
  const { scale } = useContext(FontScaleContext);
  return <details className="orbita-font-quick">
    <summary title={t("upgrade.fontSize")} aria-label={t("upgrade.fontSize") + ": " + scale + "%"}>
      <Type size={17} aria-hidden="true"/><span>{scale}%</span>
    </summary>
    <div className="orbita-font-popup"><FontScaleControl/></div>
  </details>;
}

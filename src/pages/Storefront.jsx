import { PublicRecruitment, RecruitmentHighlights, RecruitmentNews, RecruitmentNotices } from "../components/PublicRecruitment";
import { employeeLoginUrl } from "../domain/employeeAccess.js";
import { PublicInstagram } from "../components/PublicInstagram";
import { useTranslation } from "react-i18next";
import { PublicMenus } from "../components/PublicMenus";
import { MenuImage } from "../components/MenuImage";
import { createElement, useCallback, useEffect, useRef, useState } from "react";
import { repository } from "../application/repository";
import { sharedLocal } from "../infrastructure/localServerRepository";
import { localFileStore } from "../infrastructure/localFileStore";
import { isFirebase } from "../infrastructure/firebase";
import { firebaseMediaStore } from "../infrastructure/firebaseMediaStore";
import { companyAppearance } from "../domain/companyAppearance.js";
import { propertyInterestMessage, storefrontLinks, storefrontSectionUrl } from "../domain/storefront.js";
function PublicLogo({ store }) {
  const { t } = useTranslation();
  const [image, setImage] = useState(null);
  useEffect(() => {
    let active = true,
      temp = "";
    if (store.logoId) {
      if (isFirebase) firebaseMediaStore.read(store.tenantId,store.logoId,"logo",true).then(blob => { if (active && blob) { temp = URL.createObjectURL(blob); setImage({ tenantId: store.tenantId, id: store.logoId, url: temp }); } }).catch(() => {});
      else
        localFileStore
          .download(store.tenantId, store.logoId)
          .then((blob) => {
            if (active && blob) {
              temp = URL.createObjectURL(blob);
              setImage({ tenantId: store.tenantId, id: store.logoId, url: temp });
            }
          })
          .catch(() => {});
    }
    return () => {
      active = false;
      if (temp) URL.revokeObjectURL(temp);
    };
  }, [store.tenantId, store.logoId]);
  const url = image?.tenantId === store.tenantId && image?.id === store.logoId
    ? image.url
    : !isFirebase && sharedLocal && store.logoId
      ? `/__orbita-media/${encodeURIComponent(store.tenantId)}/${encodeURIComponent(store.logoId)}`
      : "";
  return url ? (
    <img
      src={url}
      alt={t("storefront.logoAlt", { name: store.name })}
      onError={() => setImage(null)}
      className="h-24 max-w-[220px] object-contain"
    />
  ) : (
    <span className="text-2xl font-bold">{store.name}</span>
  );
}
function News({ posts }) {
  const { t, i18n } = useTranslation();
  const locale = i18n.language === "ja" ? "ja-JP" : i18n.language === "en" ? "en-US" : "pt-BR";
  const postsKey = posts.map((post) => post.url).join("|");
  const [indexState, setIndexState] = useState({ key: "", index: 0 });
  const index = indexState.key === postsKey ? indexState.index : 0;
  const setIndex = useCallback((next) => setIndexState((current) => ({
    key: postsKey,
    index: typeof next === "function" ? next(current.key === postsKey ? current.index : 0) : next,
  })), [postsKey]);
  const [playing, setPlaying] = useState(
      () =>
        !globalThis.matchMedia?.("(prefers-reduced-motion: reduce)").matches,
    ),
    [hover, setHover] = useState(false);
  useEffect(() => {
    if (!playing || hover || posts.length < 2) return;
    const timer = setInterval(
      () => setIndex((i) => (i + 1) % posts.length),
      6500,
    );
    return () => clearInterval(timer);
  }, [playing, hover, posts.length, setIndex]);
  if (!posts.length) return null;
  const post = posts[index % posts.length];
  return (
    <section
      className="rounded-3xl border border-current/20 bg-surface p-6 sm:p-8"
      aria-label={t("storefront.news")}
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      onFocusCapture={() => setHover(true)}
      onBlurCapture={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setHover(false);
      }}
    >
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-2xl font-semibold">{t("storefront.shopUpdates")}</h2>
        {posts.length > 1 && (
          <button
            className="rounded-xl border px-3 py-2 text-sm"
            type="button"
            onClick={() => setPlaying((v) => !v)}
          >
            {playing ? t("storefront.pauseCarousel") : t("storefront.playCarousel")}
          </button>
        )}
      </div>
      <article
        className="orbita-adaptive-grid grid gap-6 sm:grid-cols-2"
        aria-live={playing ? "off" : "polite"}
      >
        {post.image && (
          <img
            key={post.image}
            src={post.image}
            alt=""
            referrerPolicy="no-referrer"
            loading="lazy"
            onError={(e) => {
              e.currentTarget.style.display = "none";
            }}
            className="max-h-80 w-full rounded-2xl object-contain"
          />
        )}
        <div className={post.image ? "" : "sm:col-span-2"}>
          <time className="text-sm" dateTime={post.date}>
            {Number.isNaN(new Date(post.date + "T12:00:00").getTime()) ? post.date : new Date(post.date + "T12:00:00").toLocaleDateString(locale)}
          </time>
          <h3 className="mt-2 text-2xl font-semibold">{post.title}</h3>
          <p className="mt-4 whitespace-pre-wrap leading-relaxed line-clamp-4">
            {post.summary}
          </p>
          <a
            className="mt-6 inline-block rounded-xl border px-4 py-3 font-semibold"
            href={post.url}
            target="_blank"
            rel="noopener noreferrer"
          >
            {t("storefront.originalPost")} ↗
          </a>
        </div>
      </article>
      {posts.length > 1 && (
        <div className="mt-6 flex items-center justify-between gap-3">
          <button
            type="button"
            className="rounded-lg border px-3 py-2"
            onClick={() =>
              setIndex((i) => (i - 1 + posts.length) % posts.length)
            }
          >
            {t("storefront.previous")}
          </button>
          <span>
            {t("storefront.carouselPosition", { current: index + 1, total: posts.length })}
          </span>
          <button
            type="button"
            className="rounded-lg border px-3 py-2"
            onClick={() => setIndex((i) => (i + 1) % posts.length)}
          >
            {t("storefront.next")}
          </button>
        </div>
      )}
    </section>
  );
}
let marzipanoLoader;
function loadMarzipano() {
  if (window.Marzipano) return Promise.resolve(window.Marzipano);
  if (!marzipanoLoader) marzipanoLoader = new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "https://cdn.jsdelivr.net/npm/marzipano@0.10.2/dist/marzipano.min.js";
    script.async = true;
    script.onload = () => window.Marzipano ? resolve(window.Marzipano) : reject(new Error("Marzipano unavailable"));
    script.onerror = () => reject(new Error("Marzipano unavailable"));
    document.head.appendChild(script);
  });
  return marzipanoLoader;
}
function PropertyRoomPreview({ property, tenantId }) {
  const { t } = useTranslation();
  const rooms = property.tour?.rooms || [];
  const [roomIndex, setRoomIndex] = useState(0);
  const [face, setFace] = useState("north");
  const [urls, setUrls] = useState({});
  const [rotation, setRotation] = useState({ x: -18, y: 34 });
  const [isDragging, setIsDragging] = useState(false);
  const drag = useRef(null);
  const room = rooms[Math.min(roomIndex, Math.max(rooms.length - 1, 0))];
  useEffect(() => {
    let active = true;
    const objectUrls = [];
    const surfaces = room?.surfaces || {};
    Promise.all(Object.entries(surfaces).map(async ([key, surface]) => {
      try {
        if (isFirebase) return [key, await firebaseMediaStore.url(tenantId, surface.mediaId, "property-tours", true, property.id)];
        const blob = await localFileStore.download(tenantId, surface.mediaId);
        if (!blob) return [key, ""];
        const url = URL.createObjectURL(blob); objectUrls.push(url); return [key, url];
      } catch { return [key, ""]; }
    })).then(entries => { if (active) setUrls(Object.fromEntries(entries)); });
    return () => { active = false; objectUrls.forEach(url => URL.revokeObjectURL(url)); };
  }, [tenantId, property.id, room?.id, room?.surfaces]);
  if (!rooms.length) return null;
  const maxDimension = Math.max(room.lengthCm || 1, room.widthCm || 1, room.heightCm || 1);
  const width = Math.max(80, Math.min(250, 250 * (room.widthCm || 1) / maxDimension));
  const depth = Math.max(80, Math.min(250, 250 * (room.lengthCm || 1) / maxDimension));
  const height = Math.max(75, Math.min(175, 175 * (room.heightCm || 1) / maxDimension));
  const faceSpecs = {
    north: { width, height, transform: `translate(-50%,-50%) translateZ(${depth / 2}px)` },
    south: { width, height, transform: `translate(-50%,-50%) rotateY(180deg) translateZ(${depth / 2}px)` },
    east: { width: depth, height, transform: `translate(-50%,-50%) rotateY(90deg) translateZ(${width / 2}px)` },
    west: { width: depth, height, transform: `translate(-50%,-50%) rotateY(-90deg) translateZ(${width / 2}px)` },
    floor: { width, height: depth, transform: `translate(-50%,-50%) rotateX(90deg) translateZ(${height / 2}px)` },
    ceiling: { width, height: depth, transform: `translate(-50%,-50%) rotateX(-90deg) translateZ(${height / 2}px)` },
  };
  const faceNames = ["north", "east", "south", "west", "floor", "ceiling"];
  const beginDrag = event => { event.currentTarget.setPointerCapture?.(event.pointerId); drag.current = { x: event.clientX, y: event.clientY, ...rotation }; setIsDragging(true); };
  const moveDrag = event => { if (!drag.current) return; setRotation({ x: Math.max(-70, Math.min(70, drag.current.x - (event.clientY - drag.current.y) * 0.6)), y: drag.current.y + (event.clientX - drag.current.x) * 0.7 }); };
  const endDrag = () => { drag.current = null; setIsDragging(false); };
  const currentUrl = urls[face] || "";
  return <section className="mt-5 overflow-hidden rounded-2xl border border-current/15 p-4">
    <h4 className="font-semibold">{t("storefront.roomModelTitle")}</h4>
    <p className="mt-1 text-sm opacity-75">{t("storefront.roomModelHelp")}</p>
    <div className="mt-3 flex max-w-full gap-2 overflow-x-auto pb-1">{rooms.map((item, index) => <button key={item.id} type="button" className={"shrink-0 rounded-full border px-3 py-2 text-sm " + (index === roomIndex ? "bg-brand text-white" : "")} onClick={() => { setRoomIndex(index); setFace("north"); }}>{item.name || t("propertyManagement.roomScan.types." + item.type)}</button>)}</div>
    <p className="mt-2 text-sm font-medium">{t("storefront.roomDimensions", { length: (room.lengthCm / 100).toFixed(2), width: (room.widthCm / 100).toFixed(2), height: (room.heightCm / 100).toFixed(2) })}</p>
    <div className="orbita-adaptive-grid mt-3 grid items-center gap-4 lg:grid-cols-[minmax(250px,0.8fr)_minmax(0,1.2fr)]">
      <div className="flex h-72 items-center justify-center overflow-hidden rounded-xl bg-slate-900/90" style={{ perspective: "850px", touchAction: "none" }} onPointerDown={beginDrag} onPointerMove={moveDrag} onPointerUp={endDrag} onPointerCancel={endDrag}>
        <div className="relative" style={{ width, height, transformStyle: "preserve-3d", transform: `rotateX(${rotation.x}deg) rotateY(${rotation.y}deg)`, transition: isDragging ? "none" : "transform 120ms ease-out" }}>
          {faceNames.map(name => <div key={name} onClick={() => setFace(name)} className={"absolute left-1/2 top-1/2 flex cursor-pointer items-center justify-center overflow-hidden border border-white/50 bg-slate-700/80 text-xs text-white " + (face === name ? "ring-2 ring-cyan-300" : "")} style={{ ...faceSpecs[name], backgroundImage: urls[name] ? `url("${urls[name]}")` : undefined, backgroundSize: "cover", backgroundPosition: "center" }} title={t("propertyManagement.roomScan.faces." + name)}><span className="rounded bg-black/50 px-1">{t("propertyManagement.roomScan.faces." + name)}</span></div>)}
        </div>
      </div>
      <div className="min-h-56 overflow-hidden rounded-xl bg-slate-100 dark:bg-slate-900">{currentUrl ? <img src={currentUrl} alt={t("propertyManagement.roomScan.faces." + face)} className="h-72 w-full object-contain" /> : <div className="flex h-72 items-center justify-center p-6 text-center text-sm opacity-70">{t("storefront.roomUnscanned")}</div>}</div>
    </div>
    <div className="mt-3 flex max-w-full gap-2 overflow-x-auto pb-1">{faceNames.map(name => <button key={name} type="button" className={"shrink-0 rounded-lg border px-3 py-2 text-sm " + (face === name ? "bg-brand text-white" : "")} onClick={() => setFace(name)}>{t("propertyManagement.roomScan.faces." + name)}{urls[name] ? " ✓" : ""}</button>)}</div>
  </section>;
}

function PropertyTourPreview({ property, tenantId }) {
  const { t } = useTranslation();
  const spaces = property.tour?.spaces || [];
  const [index, setIndex] = useState(0);
  const [sourceState, setSourceState] = useState({ key: "", url: "", error: false });
  const container = useRef(null);
  const current = spaces[Math.min(index, Math.max(0, spaces.length - 1))];
  const currentId = current?.id || "";
  const currentMediaId = current?.mediaId || "";
  const currentWidth = current?.width || 4096;
  const mediaKey = currentId + ":" + currentMediaId;
  const source = sourceState.key === mediaKey ? sourceState.url : "";
  const viewerError = sourceState.key === mediaKey && sourceState.error;
  const label = space => t("propertyManagement.tourAreas." + space.type, { index: space.index });
  useEffect(() => {
    let active = true, objectUrl = "";
    if (!currentMediaId) return undefined;
    const load = isFirebase
      ? firebaseMediaStore.url(tenantId, currentMediaId, "property-tours", true, property.id)
      : localFileStore.download(tenantId, currentMediaId).then(blob => {
        if (!blob) return "";
        objectUrl = URL.createObjectURL(blob);
        return objectUrl;
      });
    load.then(url => { if (active) setSourceState({ key: mediaKey, url: url || "", error: !url }); }).catch(() => { if (active) setSourceState({ key: mediaKey, url: "", error: true }); });
    return () => { active = false; if (objectUrl) URL.revokeObjectURL(objectUrl); };
  }, [tenantId, property.id, currentId, currentMediaId, mediaKey]);
  useEffect(() => {
    if (!source || !container.current || !currentId) return undefined;
    let active = true, viewer = null;
    loadMarzipano().then(Marzipano => {
      if (!active || !container.current) return;
      viewer = new Marzipano.Viewer(container.current, { controls: { mouseViewMode: "drag" } });
      const scene = viewer.createScene({
        source: Marzipano.ImageUrlSource.fromString(source),
        geometry: new Marzipano.EquirectGeometry([{ width: currentWidth }]),
        view: new Marzipano.RectilinearView({ yaw: 0, pitch: 0, fov: Math.PI / 2 }),
        pinFirstLevel: true,
      });
      scene.switchTo({ transitionDuration: 250 });
    }).catch(() => { if (active) setSourceState({ key: mediaKey, url: "", error: true }); });
    return () => { active = false; viewer?.destroy(); };
  }, [source, currentId, currentWidth, mediaKey]);
  if (!spaces.length) return null;
  const select = next => setIndex((next + spaces.length) % spaces.length);
  return <section className="mt-5 overflow-hidden rounded-2xl border border-current/15">
    <div className="p-4"><h4 className="font-semibold">{t("storefront.tourTitle")}</h4><p className="mt-1 text-sm opacity-75">{t("storefront.tourIntro")}</p></div>
    <div ref={container} role="img" aria-label={current ? label(current) : t("storefront.tourTitle")} className="min-h-72 w-full min-w-0 bg-slate-900" style={{ height: "clamp(18rem, 62vw, 27.5rem)", touchAction: "none" }} />
    {(!source || viewerError) && <p role={viewerError ? "alert" : undefined} className="px-4 py-2 text-sm opacity-75">{viewerError ? t("storefront.tourUnavailable") : t("storefront.tourLoading")}</p>}
    <div className="space-y-3 p-3">
      <div className="orbita-adaptive-grid grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2">
        <button type="button" aria-label={t("storefront.tourPrevious")} className="min-h-10 justify-self-start rounded-lg border px-3 py-2 text-sm" onClick={() => select(index - 1)}><span className="sm:hidden">‹</span><span className="hidden sm:inline">{t("storefront.tourPrevious")}</span></button>
        <span className="text-center text-sm font-medium" aria-live="polite">{label(current)}<span className="ml-2 text-xs opacity-70">{index + 1}/{spaces.length}</span></span>
        <button type="button" aria-label={t("storefront.tourNext")} className="min-h-10 justify-self-end rounded-lg border px-3 py-2 text-sm" onClick={() => select(index + 1)}><span className="sm:hidden">›</span><span className="hidden sm:inline">{t("storefront.tourNext")}</span></button>
      </div>
      <div className="max-w-full overflow-x-auto pb-1" aria-label={t("storefront.tourTitle")}>
        <div className="flex w-max min-w-full gap-2">
          {spaces.map((space, roomIndex) => <button type="button" key={space.id} aria-current={roomIndex === index ? "step" : undefined} aria-label={label(space)} className={"min-h-10 shrink-0 rounded-full border px-3 py-2 text-xs " + (roomIndex === index ? "bg-brand text-white" : "")} onClick={() => setIndex(roomIndex)}>{label(space)}</button>)}
        </div>
      </div>
    </div>
  </section>;
}
function PropertyScenePreview({ property, tenantId }) {
  const { t } = useTranslation();
  const [src, setSrc] = useState("");
  useEffect(() => {
    let active = true;
    let objectUrl = "";
    if (!property.scene?.id) return undefined;
    const load = isFirebase
      ? firebaseMediaStore.url(tenantId, property.scene.id, "property-scenes", true, property.id)
      : localFileStore.download(tenantId, property.scene.id).then(blob => {
        if (!blob) return "";
        objectUrl = URL.createObjectURL(blob);
        return objectUrl;
      });
    load.then(url => { if (active) setSrc(url || ""); }).catch(() => {});
    return () => {
      active = false;
      if (objectUrl.startsWith("blob:")) URL.revokeObjectURL(objectUrl);
    };
  }, [tenantId, property.id, property.scene?.id]);
  if (!src) return <p className="mt-4 rounded-xl border border-current/15 p-3 text-sm opacity-70">{t("storefront.sceneLoading")}</p>;
  return <div className="mt-4 overflow-hidden rounded-xl border border-current/15">
    <p className="px-3 pt-3 text-sm font-semibold">{t("storefront.sceneTitle")}</p>
    {createElement("model-viewer", { src, alt: t("storefront.sceneAlt", { title: property.title }), "camera-controls": true, "auto-rotate": true, "touch-action": "pan-y", style: { display: "block", width: "100%", height: "360px", background: "var(--surface, #f3f4f6)" } })}
  </div>;
}
function PropertyCatalog({ properties, currency, whatsapp, tenantId }) {
  const { t } = useTranslation();
  const [purpose, setPurpose] = useState("all");
  const [region, setRegion] = useState("");
  const [bedrooms, setBedrooms] = useState("0");
  const [garage, setGarage] = useState(false);
  const money = (value) => new Intl.NumberFormat("pt-BR", { style: "currency", currency: currency || "BRL" }).format((Number(value) || 0) / 100);
  const visible = properties.filter((item) => {
    const place = [item.neighborhood, item.city, item.state].filter(Boolean).join(" ").toLocaleLowerCase();
    return (purpose === "all" || item.purpose === purpose || item.purpose === "both") &&
      (!region || place.includes(region.toLocaleLowerCase())) &&
      item.bedrooms >= Number(bedrooms || 0) &&
      (!garage || item.parkingSpaces > 0);
  });
  return (
    <section id="imoveis" className="scroll-mt-8 space-y-6">
      <div><p className="text-xs font-semibold uppercase tracking-widest text-brand">{t("storefront.propertyCatalog")}</p><h2 className="mt-2 text-3xl font-semibold">{t("storefront.propertiesAvailable")}</h2><p className="mt-2 text-sm opacity-75">{t("storefront.propertyIntro")}</p></div>
      <div className="orbita-adaptive-grid grid gap-3 rounded-2xl border border-current/15 bg-surface p-4 sm:grid-cols-2 lg:grid-cols-4">
        <label className="text-sm">{t("storefront.purpose")}<select className="mt-1 w-full rounded-lg border border-current/20 bg-transparent p-2" value={purpose} onChange={(e) => setPurpose(e.target.value)}><option value="all">{t("storefront.buyAndRent")}</option><option value="sale">{t("storefront.buy")}</option><option value="rent">{t("storefront.rent")}</option></select></label>
        <label className="text-sm">{t("storefront.region")}<input className="mt-1 w-full rounded-lg border border-current/20 bg-transparent p-2" value={region} onChange={(e) => setRegion(e.target.value)} placeholder={t("storefront.regionExample")} /></label>
        <label className="text-sm">{t("storefront.bedrooms")}<select className="mt-1 w-full rounded-lg border border-current/20 bg-transparent p-2" value={bedrooms} onChange={(e) => setBedrooms(e.target.value)}><option value="0">{t("storefront.anyAmount")}</option><option value="1">{t("storefront.oneOrMore")}</option><option value="2">{t("storefront.twoOrMore")}</option><option value="3">{t("storefront.threeOrMore")}</option><option value="4">{t("storefront.fourOrMore")}</option></select></label>
        <label className="flex items-center gap-2 self-end pb-2 text-sm"><input className="w-auto" type="checkbox" checked={garage} onChange={(e) => setGarage(e.target.checked)} />{t("storefront.withGarage")}</label>
      </div>
      {!visible.length ? <p className="rounded-xl border border-current/15 p-6 text-center">{t("storefront.noProperties")}</p> : <div className="orbita-adaptive-grid grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{visible.map((item) => <article key={item.id} className="overflow-hidden rounded-2xl border border-current/15 bg-surface p-5"><p className="text-xs font-semibold uppercase tracking-wide text-brand">{item.propertyType === "apartment" ? t("storefront.propertyTypes.apartment") : item.propertyType === "house" ? t("storefront.propertyTypes.house") : item.propertyType === "land" ? t("storefront.propertyTypes.land") : item.propertyType === "lot" ? t("storefront.propertyTypes.lot") : item.propertyType === "commercial" ? t("storefront.propertyTypes.commercial") : item.propertyType === "rural" ? t("storefront.propertyTypes.rural") : t("storefront.propertyTypes.property")}</p><h3 className="mt-2 text-xl font-semibold">{item.title}</h3><p className="mt-1 text-sm opacity-75">{[item.neighborhood, item.city, item.state].filter(Boolean).join(" · ")}</p><div className="mt-4 flex flex-wrap gap-3 text-sm">{item.area > 0 && <span>{item.area} m²</span>}{item.bedrooms > 0 && <span>{t("storefront.bedroomCount", { count: item.bedrooms })}</span>}{item.bathrooms > 0 && <span>{t("storefront.bathroomCount", { count: item.bathrooms })}</span>}{item.parkingSpaces > 0 && <span>{t("storefront.parkingCount", { count: item.parkingSpaces })}</span>}</div>{item.description && <p className="mt-4 whitespace-pre-line text-sm leading-relaxed">{item.description}</p>}{item.scene?.id && <PropertyScenePreview property={item} tenantId={tenantId} />}{item.tour?.rooms?.length > 0 && <PropertyRoomPreview property={item} tenantId={tenantId} />}{item.tour?.spaces?.length > 0 && <PropertyTourPreview property={item} tenantId={tenantId} />}<div className="mt-4 space-y-1 font-semibold">{(item.purpose === "sale" || item.purpose === "both") && item.salePrice > 0 && <p>{money(item.salePrice)}</p>}{(item.purpose === "rent" || item.purpose === "both") && item.rentPrice > 0 && <p>{money(item.rentPrice)} <span className="text-xs font-normal">{t("storefront.perMonth")}</span></p>}</div>{whatsapp && <a className="mt-5 inline-flex rounded-xl bg-emerald-800 px-4 py-3 font-semibold text-white" href={`https://wa.me/${whatsapp}?text=${encodeURIComponent(propertyInterestMessage(item))}`} target="_blank" rel="noopener noreferrer">{t("storefront.interest")}</a>}</article>)}</div>}
    </section>
  );
}
function BarberServiceCatalog({ services, phone, storeName }) {
  const { t } = useTranslation();
  const money = (cents) => new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format((Number(cents) || 0) / 100);
  const message = encodeURIComponent(t("storefront.whatsappServiceMessage", { name: storeName }));
  const whatsapp = phone ? `https://wa.me/${phone}?text=${message}` : "";
  if (!services.length) return null;
  return (
    <section id="servicos" className="scroll-mt-8 space-y-5">
      <div><p className="text-xs font-semibold uppercase tracking-widest text-brand">{t("storefront.barbershop")}</p><h2 className="mt-2 text-3xl font-semibold">{t("storefront.servicesAndPrices")}</h2><p className="mt-2 text-sm opacity-75">{t("storefront.serviceIntro")}</p></div>
      <div className="orbita-adaptive-grid grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {services.map((service) => <article key={service.id} className="rounded-2xl border border-current/15 bg-surface p-5"><p className="text-xs font-semibold uppercase tracking-wide text-brand">{service.category || t("storefront.service")}</p><h3 className="mt-2 text-xl font-semibold">{service.name}</h3><p className="mt-3 text-lg font-bold">{money(service.priceCents)}</p>{whatsapp && <a className="mt-4 inline-flex min-h-11 items-center rounded-xl border px-4 py-2 text-sm font-semibold" href={whatsapp} target="_blank" rel="noopener noreferrer">{t("storefront.askOnWhatsApp")}</a>}</article>)}
      </div>
    </section>
  );
}
export function Storefront({ path }) {
  const { t } = useTranslation();
  const [storeState, setStoreState] = useState({ path: "", value: undefined });
  const store = storeState.path === path ? storeState.value : undefined;
  const [errorState, setErrorState] = useState({ path: "", message: "" });
  const error = errorState.path === path ? errorState.message : "";
  const [locationHash, setLocationHash] = useState(() => window.location.hash);
  useEffect(() => {
    let active = true;
    const refresh = () =>
      repository
        .publicStore(path)
        .then((s) => {
          if (active) {
            setStoreState({ path, value: s });
            setErrorState({ path, message: "" });
          }
        })
        .catch(() => {
          if (active)
            setErrorState({ path, message: t("storefront.refreshError") });
        });
    refresh();
    const timer = setInterval(refresh, 30000);
    window.addEventListener("focus", refresh);
    return () => {
      active = false;
      clearInterval(timer);
      window.removeEventListener("focus", refresh);
    };
  }, [path, t]);
  useEffect(() => {
    const updateHash = () => setLocationHash(window.location.hash);
    window.addEventListener("hashchange", updateHash);
    return () => window.removeEventListener("hashchange", updateHash);
  }, []);
  useEffect(() => {
    const section = new URLSearchParams(locationHash.split("?")[1] || "").get("section");
    if (!store || !section) return;
    const frame = window.requestAnimationFrame(() => {
      document.getElementById(section)?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [store, locationHash]);
  useEffect(() => {
    const profile = store?.appearance?.accessibilityProfile || "standard";
    if (profile === "standard") delete document.documentElement.dataset.colorVision;
    else document.documentElement.dataset.colorVision = profile;
    return () => { delete document.documentElement.dataset.colorVision; };
  }, [store?.appearance?.accessibilityProfile]);
  const storeName = store?.name;
  useEffect(() => {
    const previous = document.title;
    if (storeName) document.title = storeName + " · " + t("storefront.yourStore");
    return () => {
      document.title = previous;
    };
  }, [storeName, t]);
  if (store === undefined)
    return (
      <main className="p-8" role="status">
        {error || t("storefront.loadingStore")}
      </main>
    );
  if (!store)
    return (
      <main className="mx-auto max-w-xl p-8">
        <h1 className="text-2xl font-semibold">{t("storefront.siteUnavailable")}</h1>
        <p className="mt-4">
          {error ||
            t("storefront.storeNotPublished")}
        </p>
      </main>
    );
  const { site, appearance } = store,
    links = storefrontLinks(site),
    style = companyAppearance(
      appearance.backgroundColor,
      appearance.accentColor,
      appearance.fontFamily,
    );
  const menus = store.menus || [],
    heroImage =
      menus.find((m) => m.coverImageId)?.coverImageId ||
      menus.flatMap((m) => m.items).find((i) => i.imageId)?.imageId;
  return (
    <div
      className="min-h-screen w-full bg-mist text-ink"
      data-company-theme={!!appearance.backgroundColor || undefined}
      style={{ ...style, minWidth: 0 }}
    >
      <header className="border-b border-current/15 bg-surface">
        <div className="mx-auto flex w-full orbita-fluid flex-wrap items-center justify-between gap-6 px-5 py-5 lg:px-10">
          <div className="flex items-center gap-4">
            <PublicLogo store={store} />
          </div>
          <nav
            className="flex flex-wrap items-center gap-x-6 gap-y-3 text-sm font-medium"
            aria-label={t("storefront.storeNavigation")}
          >
            {store.industry === "real_estate" && store.properties?.length > 0 && <a href={storefrontSectionUrl(store.paths.home, "imoveis")}>{t("storefront.properties")}</a>}
            {store.industry === "barbershop" && store.services?.length > 0 && <a href={storefrontSectionUrl(store.paths.home, "servicos")}>{t("storefront.services")}</a>}
            {menus.length > 0 && (
              <a href={storefrontSectionUrl(store.paths.home, "cardapios")}>{t("storefront.menus")}</a>
            )}
            {store.recruitment && <a href={storefrontSectionUrl(store.paths.home, "vagas")}>{t("recruitment.title")}</a>}
            {(site.news?.length > 0 || store.recruitment?.jobs?.some(job=>job.news)) && <a href={storefrontSectionUrl(store.paths.home, "noticias")}>{t("storefront.news")}</a>}
            {site.posts.length > 0 && (
              <a href={storefrontSectionUrl(store.paths.home, "novidades")}>{t("storefront.updates")}</a>
            )}
            {(store.instagram?.posts?.length > 0 ||
              store.instagram?.stories?.length > 0) && (
              <a href={storefrontSectionUrl(store.paths.home, "instagram")}>Instagram</a>
            )}
            <a href={storefrontSectionUrl(store.paths.home, "contato")}>{t("storefront.contactLocation")}</a>
          </nav>
        </div>
      </header>
      <RecruitmentNotices recruitment={store.recruitment} path={store.paths.home}/>
      <main className="mx-auto w-full orbita-fluid space-y-16 px-5 py-10 sm:space-y-20 sm:py-14 lg:px-10">
        <section className="orbita-adaptive-grid grid items-center gap-10 py-3 lg:grid-cols-[1.2fr_1fr] lg:gap-16">
          <div className="max-w-3xl">
            <p className="mb-4 text-xs font-semibold uppercase tracking-[.2em] text-brand">
              {t("storefront.welcome", { name: store.name })}
            </p>
            <h1 className="text-4xl font-bold leading-tight sm:text-5xl lg:text-6xl">
              {site.headline || (store.industry === "real_estate" ? t("storefront.findProperty") : t("storefront.heroDefault"))}
            </h1>
            {site.description && (
              <p className="mt-6 max-w-2xl whitespace-pre-line text-base leading-8 sm:text-lg">
                {site.description}
              </p>
            )}
            <div className="mt-8 flex flex-wrap gap-3">
              {store.industry === "barbershop" && store.services?.length > 0 && (
                <a className="rounded-xl bg-emerald-800 px-5 py-3 font-semibold text-white" href={storefrontSectionUrl(store.paths.home, "servicos")}>{t("storefront.viewServices")}</a>
              )}
              {menus.length > 0 && (
                <a
                  className="rounded-xl bg-emerald-800 px-5 py-3 font-semibold text-white"
                  href={storefrontSectionUrl(store.paths.home, "cardapios")}
                >
                  {t("storefront.viewMenus")}
                </a>
              )}
              {links.whatsapp && (
                <a
                  className="rounded-xl border px-5 py-3 font-semibold"
                  href={links.whatsapp}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {t("storefront.chatOnWhatsApp")}
                </a>
              )}
            </div>
          </div>
          {heroImage ? (
            <div className="overflow-hidden rounded-3xl bg-surface">
              <MenuImage
                publicView
                tenantId={store.tenantId}
                id={heroImage}
                alt={t("storefront.optionsImageAlt", { name: store.name })}
                className="h-72 w-full object-cover sm:h-96"
              />
              <div className="p-5">
                <p className="text-sm font-medium">
                  {t("storefront.selectedOptions")}
                </p>
              </div>
            </div>
          ) : (
            <div className="rounded-3xl border border-current/15 bg-surface p-7 sm:p-10">
              <p className="text-xs font-semibold uppercase tracking-widest text-brand">
                {t("storefront.nearby")}
              </p>
              <h2 className="mt-4 text-2xl font-semibold">{t("storefront.letsTalk")}</h2>
              <p className="mt-4 leading-relaxed">
                {t("storefront.teamIntro")}
              </p>
              {site.address && (
                <p className="mt-6 text-sm leading-relaxed">{site.address}</p>
              )}
              <div className="mt-6 flex flex-wrap gap-3">
                {links.phone && (
                  <a
                    className="rounded-xl border px-4 py-3 font-medium"
                    href={links.phone}
                  >
                    {t("storefront.callStore")}
                  </a>
                )}
                {links.maps && (
                  <a
                    className="rounded-xl border px-4 py-3"
                    href={links.maps}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    {t("storefront.directions")}
                  </a>
                )}
              </div>
            </div>
          )}
        </section>
        <RecruitmentHighlights recruitment={store.recruitment} path={store.paths.home}/>
        <PublicRecruitment key={store.tenantId} recruitment={store.recruitment} path={store.paths.home} company={store.name} section={new URLSearchParams(locationHash.split("?")[1] || "").get("section")}/>
        {store.industry === "real_estate" && <PropertyCatalog properties={store.properties || []} currency={store.currency} whatsapp={site.whatsapp} tenantId={store.tenantId} />}
        {store.industry === "barbershop" && <BarberServiceCatalog services={store.services || []} phone={site.whatsapp} storeName={store.name} />}
        <PublicMenus store={store} />
        <PublicInstagram content={store.instagram} />
        {(site.news?.length > 0 || store.recruitment?.jobs?.some(job=>job.news)) && <section id="noticias" className="scroll-mt-8 space-y-5"><div><p className="text-xs font-semibold uppercase tracking-widest text-brand">{t("storefront.teamInfo")}</p><h2 className="mt-2 text-3xl font-semibold">{t("storefront.newsAndUpdates")}</h2></div><div className="orbita-adaptive-grid grid gap-5 md:grid-cols-2">{(site.news || []).map((item, index) => <article key={index} className="rounded-2xl border border-current/15 bg-surface p-5">{item.image && <img src={item.image} alt="" loading="lazy" className="mb-4 max-h-64 w-full rounded-xl object-cover" />}<time className="text-xs opacity-70">{item.date.split("-").reverse().join("/")}</time><h3 className="mt-2 text-xl font-semibold">{item.title}</h3><p className="mt-3 whitespace-pre-line leading-relaxed">{item.body}</p></article>)}</div><RecruitmentNews recruitment={store.recruitment} path={store.paths.home}/></section>}
        {site.posts.length > 0 && (
          <section id="novidades" className="scroll-mt-8 space-y-5">
            <div>
              <p className="text-xs font-semibold uppercase tracking-widest text-brand">
                {t("storefront.followStore")}
              </p>
              <h2 className="mt-2 text-3xl font-semibold">
                {t("storefront.newsAndUpdates")}
              </h2>
            </div>
            <News posts={site.posts} />
          </section>
        )}
        <section
          id="contato"
          className="scroll-mt-8 border-t border-current/15 pt-10"
        >
          <div className="orbita-adaptive-grid grid gap-10 lg:grid-cols-2">
            <div>
              <p className="text-xs font-semibold uppercase tracking-widest text-brand">
                {t("storefront.visitOrContact")}
              </p>
              <h2 className="mt-3 text-3xl font-semibold">
                {t("storefront.contactLocation")}
              </h2>
              {site.address && (
                <p className="mt-5 max-w-xl leading-relaxed">{site.address}</p>
              )}
              <div className="mt-5 flex flex-wrap gap-3">
                {links.maps && (
                  <a
                    className="rounded-xl border px-4 py-3 text-sm font-medium"
                    href={links.maps}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    {t("storefront.openGoogleMaps")}
                  </a>
                )}
                {links.geo && (
                  <a
                    className="rounded-xl border px-4 py-3 text-sm font-medium"
                    href={links.geo}
                  >
                    {t("storefront.chooseMapsApp")}
                  </a>
                )}
              </div>
            </div>
            <div className="space-y-5 rounded-3xl border border-current/15 bg-surface p-7">
              <h3 className="text-lg font-semibold">
                {t("storefront.contactAndSocial")}
              </h3>
              {links.phone && (
                <p>
                  <a className="underline" href={links.phone}>
                    +{site.phone}
                  </a>
                </p>
              )}
              {links.whatsapp && (
                <a
                  className="inline-block rounded-xl bg-emerald-800 px-5 py-3 font-semibold text-white"
                  href={links.whatsapp}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {t("storefront.chatOnWhatsApp")}
                </a>
              )}
              {site.socials.length > 0 && (
                <div className="flex flex-wrap gap-3 border-t border-current/15 pt-5">
                  {site.socials.map((s, i) => (
                    <a
                      className="rounded-xl border px-4 py-2 text-sm"
                      key={i}
                      href={s.url}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      {s.label} ↗
                    </a>
                  ))}
                </div>
              )}
            </div>
          </div>
        </section>
      </main>
      <footer className="mt-12 border-t border-current/15 bg-surface">
        <div className="mx-auto flex orbita-fluid flex-wrap justify-between gap-4 px-5 py-7 text-sm lg:px-10">
          <p>{store.name} · {t("storefront.madeWithOrbita")}</p>
          <a href={employeeLoginUrl(store.paths.login)}>{t("storefront.teamAccess")}</a>
        </div>
      </footer>
    </div>
  );
}


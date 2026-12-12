import { useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Button, Field, Card } from "../components/ui";
import { form } from "./shared";
import { getPropertySubmissionIssue } from "./propertySubmission.js";
import { propertyAttachmentStore } from "../infrastructure/propertyAttachmentStore";
import { PropertyLocationPicker } from "../components/PropertyLocationPicker";
import { PropertyPricingStudy } from "../components/PropertyPricingStudy";
import { defaultPropertyAreaBasis, emptyPropertyPricingStudy, propertyPricingStudyForEditor } from "../domain/propertyPricing";

const ACQUISITION_STAGES = [["new"], ["contacted"], ["visit_scheduled"], ["under_evaluation"], ["documentation"], ["authorized"], ["published"], ["closed"]];
const FILE_TYPES = ["image/png", "image/jpeg", "image/webp", "application/pdf", "text/plain", "application/msword", "application/vnd.openxmlformats-officedocument.wordprocessingml.document", "video/mp4", "video/webm", "video/quicktime"];

async function prepareRoomSurface(file) {
  if (!file || file.size < 1 || file.size > 20 * 1024 * 1024) throw new Error("roomInvalidSize");
  const bitmap = await createImageBitmap(file);
  try {
    if (bitmap.width < 320 || bitmap.height < 240) throw new Error("roomInvalidImage");
    const scale = Math.min(1, 2048 / Math.max(bitmap.width, bitmap.height));
    const width = Math.max(320, Math.round(bitmap.width * scale));
    const height = Math.max(240, Math.round(bitmap.height * scale));
    const canvas = document.createElement("canvas"); canvas.width = width; canvas.height = height;
    const context = canvas.getContext("2d", { alpha: false });
    if (!context) throw new Error("roomProcessingError");
    context.drawImage(bitmap, 0, 0, width, height);
    const blob = await new Promise((resolve, reject) => canvas.toBlob(value => value ? resolve(value) : reject(new Error("roomProcessingError")), "image/jpeg", 0.82));
    if (blob.size > 20 * 1024 * 1024) throw new Error("roomInvalidSize");
    return { file: new File([blob], "room-surface.jpg", { type: "image/jpeg" }), width, height };
  } finally { bitmap.close?.(); }
}

async function prepareTourPanorama(file) {
  if (!file || file.size < 1 || file.size > 20 * 1024 * 1024) throw new Error("tourInvalidSize");
  const bitmap = await createImageBitmap(file);
  try {
    const ratio = bitmap.width / bitmap.height;
    if (bitmap.width < 1600 || bitmap.height < 800 || ratio < 1.7 || ratio > 2.3) throw new Error("tourInvalidRatio");
    const cropWidth = Math.min(bitmap.width, bitmap.height * 2);
    const cropHeight = cropWidth / 2;
    const sx = (bitmap.width - cropWidth) / 2, sy = (bitmap.height - cropHeight) / 2;
    const width = Math.min(4096, Math.floor(cropWidth)), height = Math.floor(width / 2);
    const canvas = document.createElement("canvas"); canvas.width = width; canvas.height = height;
    const context = canvas.getContext("2d", { alpha: false });
    if (!context) throw new Error("tourProcessingError");
    context.drawImage(bitmap, sx, sy, cropWidth, cropHeight, 0, 0, width, height);
    const blob = await new Promise((resolve, reject) => canvas.toBlob(value => value ? resolve(value) : reject(new Error("tourProcessingError")), "image/jpeg", 0.82));
    if (blob.size > 20 * 1024 * 1024) throw new Error("tourInvalidSize");
    const safeName = (file.name || "panorama").replace(/\.[^.]+$/, "");
    return { file: new File([blob], safeName + ".jpg", { type: "image/jpeg" }), width, height };
  } finally { bitmap.close?.(); }
}

function PropertyCover({ tenantId, property }) {
  const { t } = useTranslation();
  const [srcState, setSrcState] = useState(null);
  const image = (property.attachments || []).find((file) => file.type?.startsWith("image/"));
  useEffect(() => {
    let active = true;
    let url = "";
    if (image?.id) propertyAttachmentStore.url(tenantId, image.id, property.id).then((value) => {
      url = value;
      if (active) setSrcState({ tenantId, imageId: image.id, url: value });
      else if (value.startsWith("blob:")) URL.revokeObjectURL(value);
    }).catch(() => {});
    return () => {
      active = false;
      if (url.startsWith("blob:")) URL.revokeObjectURL(url);
    };
  }, [tenantId, image?.id]);
  const src = srcState?.tenantId === tenantId && srcState.imageId === image?.id ? srcState.url : "";
  return src ? <img src={src} alt={image?.name || t("propertyManagement.propertyPhoto")} className="mb-4 h-44 w-full rounded-xl object-cover" /> : null;
}

/** Jornada guiada de captação, avaliação, documentação e gestão da carteira imobiliária. */
export function PropertyManagement({ data, member, run, busy, user, tenantId }) {
  const { t } = useTranslation();
  const steps = [t("propertyManagement.stepOwner"), t("propertyManagement.stepPurpose"), t("propertyManagement.stepFeatures"), t("propertyManagement.stepReview")];
  const rows = useMemo(() => data.properties || [], [data.properties]);
  const isOwner = member.role === "owner";
  const [editing, setEditing] = useState(null);
  const [creating, setCreating] = useState(false);
  const [purposeFilter, setPurposeFilter] = useState("all");
  const [stageFilter, setStageFilter] = useState("all");
  const [showNews, setShowNews] = useState(false);
  const [step, setStep] = useState(0);
  const [purpose, setPurpose] = useState("sale");
  const [propertyType, setPropertyType] = useState("apartment");
  const [condominiumStatus, setCondominiumStatus] = useState("not_applicable");
  const [condominiumNotes, setCondominiumNotes] = useState("");
  const [showArchived, setShowArchived] = useState(false);
  const [search, setSearch] = useState("");
  const [newsItems, setNewsItems] = useState(() => data.settings?.publicSite?.news || []);
  const [uploading, setUploading] = useState(false);
  const [sceneUploading, setSceneUploading] = useState(false);
  const [tourUploading, setTourUploading] = useState(false);
  const [tourArea, setTourArea] = useState("living-0");
  const [roomUploading, setRoomUploading] = useState(false);
  const [roomFace, setRoomFace] = useState("north");
  const [roomDraft, setRoomDraft] = useState(() => ({ id: globalThis.crypto?.randomUUID?.() || ("room-" + Date.now()), name: "", type: "bedroom", lengthCm: "", widthCm: "", heightCm: "", floorMaterial: "", wallMaterial: "", ceilingMaterial: "", ignoredObjects: "", dimensionsConfirmed: false, surfaces: {} }));
  const [fileError, setFileError] = useState("");
  const [geo, setGeo] = useState({});
  const [submitError, setSubmitError] = useState("");
  const [pricingStudy, setPricingStudy] = useState(emptyPropertyPricingStudy);
  const [targetArea, setTargetArea] = useState("");
  const [landAreaDraft, setLandAreaDraft] = useState("");
  const [marketValueDraft, setMarketValueDraft] = useState("");
  const [photoUrlState, setPhotoUrlState] = useState(null);
  const photoUrls = photoUrlState?.tenantId === tenantId &&
    photoUrlState?.propertyId === editing?.id &&
    photoUrlState?.attachments === editing?.attachments
    ? photoUrlState.urls
    : {};
  const acquisitionFormRef = useRef(null);

  useEffect(() => {
    setRoomDraft({ id: globalThis.crypto?.randomUUID?.() || ("room-" + Date.now()), name: "", type: "bedroom", lengthCm: "", widthCm: "", heightCm: "", floorMaterial: "", wallMaterial: "", ceilingMaterial: "", ignoredObjects: "", dimensionsConfirmed: false, surfaces: {} });
  }, [editing?.id]);

  useEffect(() => {
    if (!creating && !editing?.id) return;
    const frame = requestAnimationFrame(() => {
      acquisitionFormRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      acquisitionFormRef.current?.querySelector("input:not([type=hidden]), select, textarea")?.focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(frame);
  }, [creating, editing?.id]);

  useEffect(() => {
    let active = true;
    let generatedUrls = [];
    const images = (editing?.attachments || []).filter((file) => file.type?.startsWith("image/") || file.type?.startsWith("video/"));
    Promise.all(images.map(async (file) => [file.id, await propertyAttachmentStore.url(tenantId, file.id).catch(() => "")]))
      .then((entries) => {
        generatedUrls = entries.map(([, url]) => url).filter(Boolean);
        if (active) setPhotoUrlState({
          tenantId,
          propertyId: editing?.id,
          attachments: editing?.attachments,
          urls: Object.fromEntries(entries.filter(([, url]) => url)),
        });
      });
    return () => {
      active = false;
      generatedUrls.forEach((url) => { if (url.startsWith("blob:")) URL.revokeObjectURL(url); });
    };
  }, [editing?.id, editing?.attachments, tenantId]);
  const visible = useMemo(() => rows
    .filter((item) => showArchived ? item.archived === true : item.archived !== true)
    .filter((item) => isOwner || item.brokerUid === user?.uid)
    .filter((item) => [item.title, item.code, item.neighborhood, item.city, item.ownerName].join(" ").toLocaleLowerCase().includes(search.toLocaleLowerCase()))
    .filter((item) => purposeFilter === "all" || (item.purpose || "sale") === purposeFilter)
    .filter((item) => stageFilter === "all" || (item.acquisitionStage || "new") === stageFilter),
  [rows, showArchived, isOwner, user?.uid, search, purposeFilter, stageFilter]);

  function updateGeo(next) {
    setGeo(next);
    const formElement = document.querySelector("[data-property-form]");
    ["street", "number", "neighborhood", "city", "state"].forEach((name) => {
      const field = formElement?.elements.namedItem(name);
      if (field && next[name] !== undefined) field.value = next[name];
    });
  }

  async function submit(event) {
    event.preventDefault();
    const values = form(event);
    const isDraft = event.nativeEvent?.submitter?.dataset?.draft === "true";
    setSubmitError("");
    if (!isDraft) {
      const issue = getPropertySubmissionIssue({ ...values, city: values.city || geo.city });
      if (issue) {
        setStep(issue.step);
        setSubmitError(issue.message);
        return;
      }
    }
    const payload = {
      ...values,
      ...geo,
      id: editing?.id || (isDraft ? crypto.randomUUID() : ""),
      createIfMissing: isDraft && !editing?.id,
      isDraft,
      purpose,
      salePrice: purpose === "rent" ? 0 : Math.round(Number(values.salePrice || 0) * 100),
      rentPrice: purpose === "sale" ? 0 : Math.round(Number(values.rentPrice || 0) * 100),
      condominium: condominiumStatus === "known" ? Math.round(Number(values.condominium || 0) * 100) : 0,
      condominiumStatus,
      condominiumNotes: condominiumStatus === "pending" ? condominiumNotes.trim() : "",
      propertyTax: Math.round(Number(values.propertyTax || 0) * 100),
      marketValue: Math.round(Number(values.marketValue || 0) * 100),
      pricingStudy: { ...pricingStudy, samples: (pricingStudy.samples || []).map(({ price, ...sample }) => ({ ...sample, priceCents: Math.round(Number(price || 0) * 100) })) },
      ownerAskingPrice: Math.round(Number(values.ownerAskingPrice || 0) * 100),
      area: Number(values.area || 0),
      builtArea: ["land", "lot"].includes(values.propertyType) ? 0 : Number(values.area || 0),
      landArea: ["land", "lot"].includes(values.propertyType) ? Number(values.area || 0) : Number(values.landArea || 0),
      bedrooms: Number(values.bedrooms || 0),
      bathrooms: Number(values.bathrooms || 0),
      parkingSpaces: Number(values.parkingSpaces || 0),
      brokerUid: isOwner ? (values.brokerUid || user?.uid || "") : user?.uid || "",
      published: values.published === "on",
    };
    if (await run("property", payload)) {
      setEditing(null);
      setCreating(false);
      setGeo({});
      setPurpose("sale");
      setPricingStudy(emptyPropertyPricingStudy());
      setTargetArea("");
      setLandAreaDraft("");
      setPropertyType("apartment");
      setMarketValueDraft("");
      setStep(0);
    }
  }

  async function saveNews(event) {
    event.preventDefault();
    await run("propertyNews", { news: newsItems });
  }

  function updateNews(index, field, value) {
    setNewsItems((items) => items.map((item, i) => i === index ? { ...item, [field]: value } : item));
  }

  function startCreate() {
    setEditing(null);
    setCreating(true);
    setGeo({});
    setPurpose("sale");
    setPropertyType("apartment");
    setPricingStudy(emptyPropertyPricingStudy());
    setTargetArea("");
    setLandAreaDraft("");
    setMarketValueDraft("");
    setCondominiumStatus("not_applicable");
    setCondominiumNotes("");
    setStep(0);
  }

  function startEdit(item) {
    setCreating(false);
    setEditing(item);
    setPurpose(item.purpose || "sale");
    setPropertyType(item.propertyType || "apartment");
    setPricingStudy(propertyPricingStudyForEditor(item.pricingStudy, item.propertyType || "apartment", [item.neighborhood, item.city, item.state].filter(Boolean).join(", ")));
    setTargetArea(item.area ? String(item.area) : "");
    setLandAreaDraft(item.landArea ? String(item.landArea) : "");
    setMarketValueDraft(item.marketValue ? String(Number(item.marketValue) / 100) : "");
    setCondominiumStatus(item.condominiumStatus || (Number(item.condominium) > 0 ? "known" : "not_applicable"));
    setCondominiumNotes(item.condominiumNotes || "");
    setGeo({ latitude: item.latitude ?? "", longitude: item.longitude ?? "", postalCode: item.postalCode || "", street: item.street || "", number: item.number || "", neighborhood: item.neighborhood || "", city: item.city || "", state: item.state || "" });
    setStep(0);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function uploadAttachments(event) {
    const selected = [...(event.target.files || [])];
    event.target.value = "";
    if (!editing?.id || !selected.length || uploading) return;
    if (selected.length + (editing.attachments || []).length > 30) {
      setFileError(t("propertyManagement.maxAttachments"));
      return;
    }
    if (selected.some((file) => !FILE_TYPES.includes(file.type) || file.size < 1 || file.size > (file.type.startsWith("video/") ? 200 : 20) * 1024 * 1024)) {
      setFileError(t("propertyManagement.invalidFile"));
      return;
    }
    setUploading(true);
    setFileError("");
    const added = [];
    try {
      for (const file of selected) {
        const uploaded = await propertyAttachmentStore.upload(tenantId, file, editing.id);
        const metadata = { id: uploaded.id, name: uploaded.name, size: uploaded.size, type: uploaded.type };
        if (!await run("propertyAttachment", { propertyId: editing.id, attachment: metadata })) {
          await propertyAttachmentStore.remove(tenantId, uploaded.id, editing.id);
          throw new Error("Não foi possível vincular o arquivo ao imóvel.");
        }
        added.push({ ...metadata, date: new Date().toISOString() });
      }
      setEditing((current) => current ? { ...current, attachments: [...(current.attachments || []), ...added] } : current);
    } catch (error) {
      setFileError(error.message || t("propertyManagement.uploadFailed"));
    } finally {
      setUploading(false);
    }
  }

  async function uploadSceneFile(event) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!editing?.id || !file || sceneUploading) return;
    if (!file.name.toLocaleLowerCase().endsWith(".glb") || file.size < 1 || file.size > 200 * 1024 * 1024) {
      setFileError(t("propertyManagement.sceneInvalid"));
      return;
    }
    setSceneUploading(true);
    setFileError("");
    let uploaded = null;
    try {
      uploaded = await propertyAttachmentStore.uploadScene(tenantId, editing.id, file);
      const scene = { id: uploaded.id, name: uploaded.name, size: uploaded.size, type: "model/gltf-binary" };
      if (!await run("propertyScene", { propertyId: editing.id, scene })) {
        await propertyAttachmentStore.removeScene(tenantId, editing.id, uploaded.id);
        return;
      }
      setEditing(current => current ? { ...current, scene: { ...scene, date: new Date().toISOString() } } : current);
    } catch (error) {
      if (uploaded?.id) await propertyAttachmentStore.removeScene(tenantId, editing.id, uploaded.id).catch(() => {});
      setFileError(error.message || t("propertyManagement.uploadFailed"));
    } finally {
      setSceneUploading(false);
    }
  }

  async function uploadRoomSurface(event, face) {
    const source = event.target.files?.[0]; event.target.value = "";
    if (!editing?.id || !source || roomUploading) return;
    const dimensions = [roomDraft.lengthCm, roomDraft.widthCm, roomDraft.heightCm].map(Number);
    if (!roomDraft.name.trim() || dimensions.some(value => !Number.isFinite(value) || value <= 0)) {
      setFileError(t("propertyManagement.roomScan.measurementsRequired")); return;
    }
    if (roomDraft.dimensionsConfirmed !== true) {
      setFileError(t("propertyManagement.roomScan.confirmRequired")); return;
    }
    setRoomUploading(true); setFileError(""); let uploaded = null;
    try {
      const prepared = await prepareRoomSurface(source);
      uploaded = await propertyAttachmentStore.uploadTourPanorama(tenantId, editing.id, prepared.file);
      const surface = { mediaId: uploaded.id, size: uploaded.size, width: prepared.width, height: prepared.height };
      const nextRoom = { ...roomDraft, lengthCm: Math.round(dimensions[0]), widthCm: Math.round(dimensions[1]), heightCm: Math.round(dimensions[2]), surfaces: { ...(roomDraft.surfaces || {}), [face]: surface } };
      if (!await run("propertyRoom", { propertyId: editing.id, roomId: roomDraft.id, room: nextRoom })) {
        await propertyAttachmentStore.removeTourPanorama(tenantId, editing.id, uploaded.id).catch(() => {}); return;
      }
      setRoomDraft(nextRoom);
      setEditing(current => current ? { ...current, tour: { ...(current.tour || {}), rooms: [...(current.tour?.rooms || []).filter(item => item.id !== nextRoom.id), { ...nextRoom, updatedAt: new Date().toISOString() }] } } : current);
    } catch (error) {
      if (uploaded?.id) await propertyAttachmentStore.removeTourPanorama(tenantId, editing.id, uploaded.id).catch(() => {});
      setFileError(error.message?.startsWith("room") ? t("propertyManagement.roomScan." + error.message.replace("room", "").replace(/^./, c => c.toLowerCase())) : (error.message || t("propertyManagement.uploadFailed")));
    } finally { setRoomUploading(false); }
  }

  async function saveRoomDimensions() {
    if (!editing?.id || !(roomDraft.surfaces && Object.keys(roomDraft.surfaces).length)) return;
    const dimensions = [roomDraft.lengthCm, roomDraft.widthCm, roomDraft.heightCm].map(Number);
    if (!roomDraft.name.trim() || dimensions.some(value => !Number.isFinite(value) || value <= 0)) {
      setFileError(t("propertyManagement.roomScan.measurementsRequired")); return;
    }
    if (roomDraft.dimensionsConfirmed !== true) {
      setFileError(t("propertyManagement.roomScan.confirmRequired")); return;
    }
    const nextRoom = { ...roomDraft, lengthCm: Math.round(dimensions[0]), widthCm: Math.round(dimensions[1]), heightCm: Math.round(dimensions[2]) };
    if (await run("propertyRoom", { propertyId: editing.id, roomId: nextRoom.id, room: nextRoom })) {
      setRoomDraft(nextRoom);
      setEditing(current => current ? { ...current, tour: { ...(current.tour || {}), rooms: [...(current.tour?.rooms || []).filter(item => item.id !== nextRoom.id), nextRoom] } } : current);
    }
  }

  function selectRoomForEditing(room) {
    setRoomDraft({ ...room, lengthCm: String(room.lengthCm || ""), widthCm: String(room.widthCm || ""), heightCm: String(room.heightCm || ""), surfaces: room.surfaces || {} });
    setFileError("");
  }

  function createRoomDraft() {
    setRoomDraft({ id: globalThis.crypto?.randomUUID?.() || ("room-" + Date.now()), name: "", type: "bedroom", lengthCm: "", widthCm: "", heightCm: "", floorMaterial: "", wallMaterial: "", ceilingMaterial: "", ignoredObjects: "", dimensionsConfirmed: false, surfaces: {} });
    setFileError("");
  }

  async function uploadTourPanorama(event, area) {
    const source = event.target.files?.[0]; event.target.value = "";
    if (!editing?.id || !source || tourUploading) return;
    setTourUploading(true); setFileError(""); let uploaded = null;
    try {
      const prepared = await prepareTourPanorama(source);
      uploaded = await propertyAttachmentStore.uploadTourPanorama(tenantId, editing.id, prepared.file);
      const space = { id: area.id, type: area.type, index: area.index, mediaId: uploaded.id, size: uploaded.size, width: prepared.width, height: prepared.height, contentType: "image/jpeg", capturedAt: new Date().toISOString() };
      const previous = (editing.tour?.spaces || []).find(item => item.id === area.id);
      if (!await run("propertyTour", { propertyId: editing.id, space })) { await propertyAttachmentStore.removeTourPanorama(tenantId, editing.id, uploaded.id).catch(() => {}); return; }
      setEditing(current => current ? { ...current, tour: { spaces: [...(current.tour?.spaces || []).filter(item => item.id !== area.id), space] } } : current);
      if (previous?.mediaId) await propertyAttachmentStore.removeTourPanorama(tenantId, editing.id, previous.mediaId).catch(() => {});
    } catch (error) {
      if (uploaded?.id) await propertyAttachmentStore.removeTourPanorama(tenantId, editing.id, uploaded.id).catch(() => {});
      setFileError(error.message?.startsWith("tour") ? t("propertyManagement." + error.message) : (error.message || t("propertyManagement.uploadFailed")));
    } finally { setTourUploading(false); }
  }

  async function removeTourPanorama(space) {
    if (!confirm(t("propertyManagement.tourRemoveConfirm"))) return;
    if (await run("propertyTour", { propertyId: editing.id, removeId: space.id })) {
      await propertyAttachmentStore.removeTourPanorama(tenantId, editing.id, space.mediaId).catch(() => {});
      setEditing(current => current ? { ...current, tour: { spaces: (current.tour?.spaces || []).filter(item => item.id !== space.id) } } : current);
    }
  }

  async function removeSceneAsset() {
    if (!editing?.scene?.id || !confirm(t("propertyManagement.confirmRemoveScene"))) return;
    if (await run("propertyScene", { propertyId: editing.id, scene: null })) {
      await propertyAttachmentStore.removeScene(tenantId, editing.id, editing.scene.id).catch(() => {});
      setEditing(current => current ? { ...current, scene: null } : current);
    }
  }

  async function downloadAttachment(file) {
    try {
      const blob = await propertyAttachmentStore.download(tenantId, file.id, editing.id);
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = file.name;
      anchor.click();
      URL.revokeObjectURL(url);
    } catch (error) {
      setFileError(error.message || "Arquivo não encontrado.");
    }
  }

  async function removeAttachment(file) {
    if (!confirm(t("propertyManagement.confirmRemoveAttachment"))) return;
    if (await run("propertyAttachment", { propertyId: editing.id, removeId: file.id })) {
      await propertyAttachmentStore.remove(tenantId, file.id, editing.id);
      setEditing((current) => current ? { ...current, attachments: (current.attachments || []).filter((item) => item.id !== file.id) } : current);
    }
  }

  const money = (cents) => new Intl.NumberFormat("pt-BR", {
    style: "currency", currency: data.settings?.currency || "BRL",
  }).format((Number(cents) || 0) / 100);

  const stageLabel = (value) => t(`propertyManagement.stages.${value || "new"}`);
  const purposeLabel = (value) => value === "both" ? t("propertyManagement.saleRent") : value === "rent" ? t("propertyManagement.rent") : t("propertyManagement.sale");
  const activeRows = rows.filter((item) => showArchived ? item.archived === true : item.archived !== true).filter((item) => isOwner || item.brokerUid === user?.uid);
  const countByStage = (stage) => activeRows.filter((item) => (item.acquisitionStage || "new") === stage).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold">{creating || editing ? (editing ? t("propertyManagement.editListing") : t("propertyManagement.newListing")) : showNews ? t("propertyManagement.sitePublications") : showArchived ? t("propertyManagement.archivedListings") : t("propertyManagement.portfolio")}</h2>
          <p className="mt-1 text-sm text-slate-500">{creating || editing ? t("propertyManagement.wizardHelp") : showNews ? t("propertyManagement.newsHelp") : showArchived ? t("propertyManagement.archivedHelp") : t("propertyManagement.portfolioHelp")}</p>
        </div>
        {!creating && !editing && !showNews && !showArchived && <Button onClick={startCreate}>{t("propertyManagement.capture")}</Button>}
      </div>

      {!creating && !editing && <nav aria-label={t("propertyManagement.sections")} className="grid grid-cols-3 gap-2">
        <button type="button" onClick={() => { setShowArchived(false); setShowNews(false); setSearch(""); setPurposeFilter("all"); setStageFilter("all"); }} aria-current={!showArchived && !showNews ? "page" : undefined} className={"rounded-xl border px-3 py-3 text-sm font-semibold transition " + (!showArchived && !showNews ? "border-emerald-700 bg-emerald-700 text-white" : "border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800")}>{t("propertyManagement.portfolio")} <span className="ml-1 opacity-80">({rows.filter((item) => item.archived !== true && (isOwner || item.brokerUid === user?.uid)).length})</span></button>
        <button type="button" onClick={() => { setShowArchived(true); setShowNews(false); setSearch(""); setPurposeFilter("all"); setStageFilter("all"); }} aria-current={showArchived ? "page" : undefined} className={"rounded-xl border px-3 py-3 text-sm font-semibold transition " + (showArchived ? "border-emerald-700 bg-emerald-700 text-white" : "border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800")}>{t("propertyManagement.archivedListings")} <span className="ml-1 opacity-80">({rows.filter((item) => item.archived === true && (isOwner || item.brokerUid === user?.uid)).length})</span></button>
        <button type="button" onClick={() => { setShowArchived(false); setShowNews(true); setSearch(""); setPurposeFilter("all"); setStageFilter("all"); }} aria-current={showNews ? "page" : undefined} className={"rounded-xl border px-3 py-3 text-sm font-semibold transition " + (showNews ? "border-emerald-700 bg-emerald-700 text-white" : "border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800")}>{t("propertyManagement.sitePublications")}</button>
      </nav>}

      {!creating && !editing && !showNews && !showArchived && <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {[
          [t("propertyManagement.portfolioCount"), activeRows.length],
          [t("propertyManagement.newListings"), countByStage("new")],
          [t("propertyManagement.evaluation"), countByStage("under_evaluation")],
          [t("propertyManagement.publishedAuthorized"), countByStage("authorized") + countByStage("published")],
        ].map(([label, value]) => <Card key={label}><p className="text-sm text-slate-500">{label}</p><p className="mt-2 text-3xl font-semibold tabular-nums">{value}</p></Card>)}
      </div>}

      {(creating || editing) && (
        <div ref={acquisitionFormRef} className="scroll-mt-6" tabIndex={-1}>
        <Card title={editing ? t("propertyManagement.editListing") : t("propertyManagement.newListingTitle")}>
          <div className="mb-5 flex flex-wrap items-center justify-between gap-2"><p className="text-sm text-slate-500">{t("propertyManagement.wizardIntro")}</p><Button type="button" secondary onClick={() => { setEditing(null); setCreating(false); setPurpose("sale"); setStep(0); }}>{t("propertyManagement.closeForm")}</Button></div>
          <div className="mb-6 grid grid-cols-2 gap-2 md:grid-cols-4">
            {steps.map((label, index) => <button key={label} type="button" onClick={() => { setSubmitError(""); setStep(index); }} className={"rounded-xl border p-3 text-left text-sm transition " + (step === index ? "border-brand bg-emerald-50 font-semibold text-brand dark:bg-emerald-950" : "border-slate-200 hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800")}><span className="mb-1 block text-xs text-slate-400">{t("propertyManagement.step", { number: index + 1 })}</span>{label}</button>)}
          </div>
          <form data-property-form="true" key={editing?.id || (creating ? "new-property" : "closed")} onSubmit={submit} className="space-y-5">
            <section className={step === 0 ? "grid gap-4 sm:grid-cols-2 lg:grid-cols-3" : "hidden"}>
              <Field label={t("propertyManagement.ownerName")}><input name="ownerName" autoComplete="name" defaultValue={editing?.ownerName || ""} maxLength={120} placeholder={t("propertyManagement.fullName")} /></Field>
              <Field label={t("propertyManagement.ownerPhone")}><input name="ownerPhone" autoComplete="tel" defaultValue={editing?.ownerPhone || ""} maxLength={50} placeholder={t("propertyManagement.phonePlaceholder")} /></Field>
              <Field label={t("propertyManagement.ownerEmail")}><input name="ownerEmail" autoComplete="email" type="email" defaultValue={editing?.ownerEmail || ""} maxLength={254} /></Field>
              <Field label={t("propertyManagement.propertyTitle")}><input name="title" defaultValue={editing?.title || ""} placeholder={t("propertyManagement.propertyTitlePlaceholder")} maxLength={120} /></Field>
              <Field label={t("propertyManagement.internalCode")}><input name="code" defaultValue={editing?.code || ""} placeholder={t("propertyManagement.codePlaceholder")} maxLength={30} /></Field>
              <Field label={t("propertyManagement.propertyType")}><select name="propertyType" value={propertyType} onChange={event => { const nextType = event.target.value; setPropertyType(nextType); setPricingStudy(current => ({ ...current, subject: { ...(current.subject || {}), propertyType: nextType, areaBasis: defaultPropertyAreaBasis(nextType) }, samples: (current.samples || []).map(sample => (!sample.area && !sample.price && !sample.source && !sample.location) ? { ...sample, propertyType: nextType, areaBasis: defaultPropertyAreaBasis(nextType) } : sample) })); }}><option value="house">{t("propertyManagement.types.house")}</option><option value="apartment">{t("propertyManagement.types.apartment")}</option><option value="land">{t("propertyManagement.types.land")}</option><option value="lot">{t("propertyManagement.types.lot")}</option><option value="commercial">{t("propertyManagement.types.commercial")}</option><option value="rural">{t("propertyManagement.types.rural")}</option><option value="other">{t("propertyManagement.types.other")}</option></select></Field>
              {isOwner && <Field label={t("propertyManagement.responsibleBroker")}><select name="brokerUid" defaultValue={editing?.brokerUid || user?.uid || ""}><option value={user?.uid || ""}>{t("propertyManagement.fullName")}</option>{(data.employees || []).filter((employee) => employee.active && employee.role === "broker").map((employee) => <option key={employee.uid} value={employee.uid}>{employee.name}</option>)}</select></Field>}
            </section>
            <section className={step === 1 ? "grid gap-4 sm:grid-cols-2 lg:grid-cols-3" : "hidden"}>
              <Field label={t("propertyManagement.purpose")}><select name="purpose" value={purpose} onChange={(event) => setPurpose(event.target.value)}><option value="sale">{t("propertyManagement.sale")}</option><option value="rent">{t("propertyManagement.rent")}</option><option value="both">{t("propertyManagement.saleRent")}</option></select></Field>
              <div className={(purpose === "sale" || purpose === "both") ? "" : "hidden"}><Field label={t("propertyManagement.salePrice")}><input name="salePrice" type="number" min="0" step="0.01" defaultValue={editing?.salePrice ? editing.salePrice / 100 : ""} /></Field></div>
              <div className={(purpose === "rent" || purpose === "both") ? "" : "hidden"}><Field label={t("propertyManagement.rentPrice")}><input name="rentPrice" type="number" min="0" step="0.01" defaultValue={editing?.rentPrice ? editing.rentPrice / 100 : ""} /></Field></div>
              <div className="grid gap-4 sm:col-span-2 sm:grid-cols-2">
                <Field label={t("propertyManagement.condominium")}><select name="condominiumStatus" value={condominiumStatus} onChange={(event) => setCondominiumStatus(event.target.value)}><option value="not_applicable">{t("propertyManagement.ownership.none")}</option><option value="known">{t("propertyManagement.ownership.known")}</option><option value="pending">{t("propertyManagement.ownership.pending")}</option></select></Field>
                <div className={condominiumStatus === "known" ? "" : "hidden"}><Field label={t("propertyManagement.condominiumPrice")}><input name="condominium" type="number" min="0" step="0.01" defaultValue={editing?.condominium ? editing.condominium / 100 : ""} /></Field></div>
                <Field label={t("propertyManagement.propertyTax")}><input name="propertyTax" type="number" min="0" step="0.01" defaultValue={editing?.propertyTax ? editing.propertyTax / 100 : ""} /></Field>
                {condominiumStatus === "pending" && <div className="sm:col-span-2"><Field label={t("propertyManagement.condominiumQuestion")}><textarea name="condominiumNotes" rows="2" maxLength="1000" value={condominiumNotes} onChange={(event) => setCondominiumNotes(event.target.value)} placeholder={t("propertyManagement.condominiumPlaceholder")} /></Field></div>}
              </div>
              <Field label={t("propertyManagement.marketValue")}><input name="marketValue" type="number" min="0" step="0.01" value={marketValueDraft} onChange={event=>setMarketValueDraft(event.target.value)} /></Field>
              <Field label={t("propertyManagement.minimumPrice")}><input name="ownerAskingPrice" type="number" min="0" step="0.01" defaultValue={editing?.ownerAskingPrice ? editing.ownerAskingPrice / 100 : ""} /></Field>
              <Field label={t("propertyManagement.acquisitionStage")}><select name="acquisitionStage" defaultValue={editing?.acquisitionStage || "new"}>{ACQUISITION_STAGES.map(([value]) => <option key={value} value={value}>{stageLabel(value)}</option>)}</select></Field>
              <Field label={t("propertyManagement.exclusiveUntil")}><input name="exclusivityUntil" type="date" defaultValue={editing?.exclusivityUntil || ""} /></Field>
              <div className="sm:col-span-2 lg:col-span-3"><Field label={t("propertyManagement.evaluationNotes")}><textarea name="evaluationNotes" rows="3" maxLength={3000} defaultValue={editing?.evaluationNotes || ""} placeholder={t("propertyManagement.evaluationPlaceholder")} /></Field></div>
            </section>
            <section className={step === 2 ? "grid gap-4 sm:grid-cols-2 lg:grid-cols-3" : "hidden"}>
              <Field label={t(["land", "lot"].includes(propertyType) ? "propertyManagement.areaLand" : "propertyManagement.areaBuilt")}><input name="area" type="number" min="0" step="0.01" value={targetArea} onChange={event=>setTargetArea(event.target.value)} /></Field>
              {!["land", "lot"].includes(propertyType) && <Field label={t("propertyManagement.areaLand")}><input name="landArea" type="number" min="0" step="0.01" value={landAreaDraft} onChange={event=>setLandAreaDraft(event.target.value)} /></Field> }
              <Field label={t("propertyManagement.bedrooms")}><input name="bedrooms" type="number" min="0" max="100" defaultValue={editing?.bedrooms || 0} /></Field>
              <Field label={t("propertyManagement.bathrooms")}><input name="bathrooms" type="number" min="0" max="100" defaultValue={editing?.bathrooms || 0} /></Field>
              <Field label={t("propertyManagement.parking")}><input name="parkingSpaces" type="number" min="0" max="100" defaultValue={editing?.parkingSpaces || 0} /></Field>
              <Field label={t("propertyManagement.street")}><input name="street" defaultValue={editing?.street || ""} maxLength={120} /></Field>
              <Field label={t("propertyManagement.number")}><input name="number" defaultValue={editing?.number || ""} maxLength={80} /></Field>
              <Field label={t("propertyManagement.neighborhood")}><input name="neighborhood" defaultValue={editing?.neighborhood || ""} maxLength={80} /></Field>
              <Field label={t("propertyManagement.city")}><input name="city" defaultValue={editing?.city || ""} maxLength={80} /></Field>
              <Field label="UF"><input name="state" defaultValue={editing?.state || ""} maxLength={2} /></Field>
              <PropertyLocationPicker value={geo} onChange={updateGeo} active={step === 2} />
              <div className="sm:col-span-2 lg:col-span-3"><PropertyPricingStudy value={pricingStudy} targetArea={{ built: targetArea, land: landAreaDraft }} targetPropertyType={propertyType} targetLocation={[geo.neighborhood, geo.city, geo.state].filter(Boolean).join(", ")} onChange={setPricingStudy} onApply={amount=>setMarketValueDraft(String(amount))} /></div>
              <div className="sm:col-span-2 lg:col-span-3"><Field label={t("propertyManagement.features")}><textarea name="description" rows="4" defaultValue={editing?.description || ""} maxLength={3000} placeholder={t("propertyManagement.featuresPlaceholder")} /></Field></div>
            </section>
            <section className={step === 3 ? "space-y-4" : "hidden"}>
              <Field label={t("propertyManagement.commercialStatus")}><select name="status" defaultValue={editing?.status || "available"}><option value="available">{t("propertyManagement.available")}</option><option value="reserved">{t("propertyManagement.reserved")}</option><option value="negotiating">{t("propertyManagement.negotiation")}</option><option value="sold">{t("propertyManagement.sold")}</option><option value="rented">{t("propertyManagement.rented")}</option></select></Field>
              <label className="flex items-center gap-2 text-sm"><input className="w-auto" type="checkbox" name="published" defaultChecked={editing?.published === true} />{t("propertyManagement.publishAuthorized")}</label>
              <p className="text-xs text-slate-500">A publicação exige a etapa “Autorizado para divulgação” ou “Captado e publicado”.</p>
              {!editing?.id && <p className="rounded-lg bg-slate-50 p-3 text-sm text-slate-600 dark:bg-slate-900">Para adicionar fotos e documentos, salve primeiro como rascunho. Depois, abra a captação e inclua os arquivos.</p>}
              <div className="rounded-xl bg-slate-50 p-4 text-sm dark:bg-slate-900"><b>Conferência antes de salvar</b><p className="mt-2">Confira proprietário, finalidade, valores, avaliação e localização.</p>
                {condominiumStatus === "pending" && <div className="mt-3 rounded-lg border border-amber-300 bg-amber-50 p-3 text-amber-900 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-200"><b>Condomínio pendente de confirmação</b><p className="mt-1">{condominiumNotes.trim() || "Nenhuma observação registrada ainda."}</p></div>}
                {condominiumStatus === "known" && <p className="mt-2">Condomínio: valor informado no cadastro.</p>}
                {condominiumStatus === "not_applicable" && <p className="mt-2">Condomínio: não possui ou não se aplica.</p>}
              </div>
            </section>
            {submitError && <p role="alert" className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-200">{submitError}</p>}
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-4">
              {step > 0 ? <Button type="button" secondary onClick={() => { setSubmitError(""); setStep((value) => Math.max(0, value - 1)); }}>{t("propertyManagement.back")}</Button> : <span />}
              <div className="flex flex-wrap gap-2">
                <Button type="submit" secondary data-draft="true" disabled={busy}>{busy ? t("propertyManagement.saving") : "Salvar rascunho"}</Button>
                {step < steps.length - 1 ? <Button type="button" onClick={() => { setSubmitError(""); setStep((value) => Math.min(steps.length - 1, value + 1)); }}>{t("propertyManagement.next")}</Button> : <Button type="submit" disabled={busy}>{busy ? t("propertyManagement.saving") : editing ? t("propertyManagement.finishListing") : t("propertyManagement.saveListing")}</Button>}
              </div>
            </div>
          </form>
        </Card>
        </div>
      )}

      {editing?.id && (
        <Card title="Fotos, documentos e contratos">
          <section className="mb-5 rounded-2xl border border-cyan-300 bg-cyan-50/50 p-4 dark:border-cyan-900 dark:bg-cyan-950/20">
            <div className="flex flex-wrap items-start justify-between gap-3"><div><h3 className="font-semibold">{t("propertyManagement.tourTitle")}</h3><p className="mt-1 max-w-3xl text-sm text-slate-600 dark:text-slate-300">{t("propertyManagement.tourIntro")}</p></div><span className="rounded-full border px-3 py-1 text-xs">{t("propertyManagement.tourPointCount", { count: editing.tour?.spaces?.length || 0 })}</span></div>
            <p className="mt-3 text-sm">{editing.latitude != null && editing.latitude !== "" && Number.isFinite(Number(editing.latitude)) && editing.longitude != null && editing.longitude !== "" && Number.isFinite(Number(editing.longitude)) ? t("propertyManagement.tourMapLinked") : t("propertyManagement.tourMapMissing")}</p>
            <p className="mt-2 text-xs text-slate-500">{t("propertyManagement.tourCaptureHelp")}</p>
            {(() => {
              const areas = [
                { id: "entrance-0", type: "entrance", index: 0 },
                { id: "living-0", type: "living", index: 0 },
                { id: "kitchen-0", type: "kitchen", index: 0 },
                ...Array.from({ length: Math.min(20, Number(editing.bedrooms) || 0) }, (_, index) => ({ id: "bedroom-" + (index + 1), type: "bedroom", index: index + 1 })),
                ...Array.from({ length: Math.min(20, Number(editing.bathrooms) || 0) }, (_, index) => ({ id: "bathroom-" + (index + 1), type: "bathroom", index: index + 1 })),
                { id: "exterior-0", type: "exterior", index: 0, optional: true }, { id: "balcony-0", type: "balcony", index: 0, optional: true },
              ];
              const currentArea = areas.find(item => item.id === tourArea) || areas[0];
              const spaces = editing.tour?.spaces || [];
              const areaLabel = area => t("propertyManagement.tourAreas." + area.type, { index: area.index });
              const hasPin = editing.latitude != null && editing.latitude !== "" && editing.longitude != null && editing.longitude !== "" && Number.isFinite(Number(editing.latitude)) && Number.isFinite(Number(editing.longitude));
              return <div className="mt-4 grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(280px,0.9fr)]">
                <div><label className="block text-sm font-medium">{t("propertyManagement.tourArea")}<select className="mt-1 w-full" value={currentArea.id} onChange={event => setTourArea(event.target.value)}>{areas.map(area => <option key={area.id} value={area.id}>{areaLabel(area)}{area.optional ? " · " + t("propertyManagement.tourOptional") : ""}{spaces.some(item => item.id === area.id) ? " ✓" : ""}</option>)}</select></label>
                  <label className={"mt-3 flex min-h-12 items-center justify-center rounded-xl px-4 py-3 text-center font-semibold text-white " + (hasPin && !tourUploading && !busy ? "cursor-pointer bg-cyan-600 hover:bg-cyan-700" : "cursor-not-allowed bg-slate-400")}>{spaces.some(item => item.id === currentArea.id) ? t("propertyManagement.tourReplace") : t("propertyManagement.tourCapture")}<input className="sr-only" type="file" accept="image/jpeg,image/png,image/webp" capture="environment" disabled={tourUploading || busy || !hasPin} onChange={event => uploadTourPanorama(event, currentArea)} /></label>
                  {tourUploading && <p className="mt-2 text-sm text-slate-500">{t("propertyManagement.tourUploading")}</p>}
                </div>
                <div className="space-y-2">{spaces.length ? [...spaces].sort((a,b) => areas.findIndex(x => x.id === a.id) - areas.findIndex(x => x.id === b.id)).map(space => { const area = areas.find(item => item.id === space.id) || { type: space.type, index: space.index }; return <div key={space.id} className="flex items-center justify-between gap-3 rounded-xl border bg-white p-3 text-sm dark:bg-slate-900"><span className="font-medium">{areaLabel(area)} · {t("propertyManagement.tourSaved")}</span><button type="button" className="text-red-600 underline" onClick={() => removeTourPanorama(space)}>{t("propertyManagement.remove")}</button></div>; }) : <p className="rounded-xl border border-dashed p-3 text-sm text-slate-500">{t("propertyManagement.tourNoSpaces")}</p>}</div>
              </div>;
            })()}
          </section>
          <section className="mb-5 rounded-2xl border border-cyan-300/60 bg-cyan-50/50 p-4 dark:bg-cyan-950/10">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div><h3 className="font-semibold">{t("propertyManagement.roomScan.title")}</h3><p className="mt-1 max-w-3xl text-sm text-slate-600 dark:text-slate-300">{t("propertyManagement.roomScan.intro")}</p></div>
              <button type="button" className="rounded-lg border px-3 py-2 text-sm" onClick={createRoomDraft}>{t("propertyManagement.roomScan.newRoom")}</button>
            </div>
            <p className="mt-3 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-950/30 dark:text-amber-100">{t("propertyManagement.roomScan.measurementNote")}</p>
            {(editing.tour?.rooms || []).length > 0 && <div className="mt-3 flex max-w-full gap-2 overflow-x-auto pb-1">{editing.tour.rooms.map(room => <button key={room.id} type="button" className={"shrink-0 rounded-full border px-3 py-2 text-sm " + (roomDraft.id === room.id ? "border-cyan-600 bg-cyan-600 text-white" : "")} onClick={() => selectRoomForEditing(room)}>{room.name || room.type}</button>)}</div>}
            <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <Field label={t("propertyManagement.roomScan.name")}><input className={form.input} value={roomDraft.name} onChange={e => setRoomDraft(v => ({ ...v, name: e.target.value }))} placeholder={t("propertyManagement.roomScan.namePlaceholder")} /></Field>
              <Field label={t("propertyManagement.roomScan.type")}><select className={form.input} value={roomDraft.type} onChange={e => setRoomDraft(v => ({ ...v, type: e.target.value }))}>{["entrance","living","kitchen","bedroom","bathroom","office","balcony","exterior","other"].map(type => <option key={type} value={type}>{t("propertyManagement.roomScan.types." + type)}</option>)}</select></Field>
              <Field label={t("propertyManagement.roomScan.length")}><input className={form.input} type="number" min="0.5" step="0.01" value={roomDraft.lengthCm === "" ? "" : Number(roomDraft.lengthCm) / 100} onChange={e => setRoomDraft(v => ({ ...v, lengthCm: e.target.value === "" ? "" : String(Math.round(Number(e.target.value) * 100)) }))} placeholder="m" /></Field>
              <Field label={t("propertyManagement.roomScan.width")}><input className={form.input} type="number" min="0.5" step="0.01" value={roomDraft.widthCm === "" ? "" : Number(roomDraft.widthCm) / 100} onChange={e => setRoomDraft(v => ({ ...v, widthCm: e.target.value === "" ? "" : String(Math.round(Number(e.target.value) * 100)) }))} placeholder="m" /></Field>
              <Field label={t("propertyManagement.roomScan.height")}><input className={form.input} type="number" min="1" step="0.01" value={roomDraft.heightCm === "" ? "" : Number(roomDraft.heightCm) / 100} onChange={e => setRoomDraft(v => ({ ...v, heightCm: e.target.value === "" ? "" : String(Math.round(Number(e.target.value) * 100)) }))} placeholder="m" /></Field>
              <Field label={t("propertyManagement.roomScan.floorMaterial")}><input className={form.input} value={roomDraft.floorMaterial || ""} onChange={e => setRoomDraft(v => ({ ...v, floorMaterial: e.target.value }))} placeholder={t("propertyManagement.roomScan.materialPlaceholder")} /></Field>
              <Field label={t("propertyManagement.roomScan.wallMaterial")}><input className={form.input} value={roomDraft.wallMaterial || ""} onChange={e => setRoomDraft(v => ({ ...v, wallMaterial: e.target.value }))} placeholder={t("propertyManagement.roomScan.materialPlaceholder")} /></Field>
              <Field label={t("propertyManagement.roomScan.ceilingMaterial")}><input className={form.input} value={roomDraft.ceilingMaterial || ""} onChange={e => setRoomDraft(v => ({ ...v, ceilingMaterial: e.target.value }))} placeholder={t("propertyManagement.roomScan.materialPlaceholder")} /></Field>
              <Field label={t("propertyManagement.roomScan.objects")}><input className={form.input} value={roomDraft.ignoredObjects || ""} onChange={e => setRoomDraft(v => ({ ...v, ignoredObjects: e.target.value }))} placeholder={t("propertyManagement.roomScan.objectsPlaceholder")} /></Field>
            </div>
            <label className="mt-3 flex items-start gap-2 text-sm"><input type="checkbox" checked={roomDraft.dimensionsConfirmed === true} onChange={e => setRoomDraft(v => ({ ...v, dimensionsConfirmed: e.target.checked }))} /><span>{t("propertyManagement.roomScan.confirmDimensions")}</span></label>
            {(roomDraft.surfaces && Object.keys(roomDraft.surfaces).length > 0) && <button type="button" className="mt-3 rounded-lg border px-3 py-2 text-sm" onClick={saveRoomDimensions} disabled={busy || roomUploading}>{t("propertyManagement.roomScan.saveMeasurements")}</button>}
            <div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {["north","east","south","west","floor","ceiling"].map(face => {
                const surface = roomDraft.surfaces?.[face];
                return <label key={face} className={"flex min-h-14 cursor-pointer items-center justify-between gap-3 rounded-xl border p-3 text-sm " + (surface ? "border-emerald-400 bg-emerald-50 dark:bg-emerald-950/20" : "border-dashed")}>
                  <span><b>{t("propertyManagement.roomScan.faces." + face)}</b><span className="ml-2 opacity-70">{surface ? t("propertyManagement.roomScan.captured") : t("propertyManagement.roomScan.capture")}</span></span>
                  <input className="sr-only" type="file" accept="image/jpeg,image/png,image/webp" capture="environment" disabled={roomUploading || busy} onChange={e => uploadRoomSurface(e, face)} />
                </label>;
              })}
            </div>
            {roomUploading && <p className="mt-2 text-sm text-cyan-700">{t("propertyManagement.roomScan.uploading")}</p>}
          </section>
          <p className="mb-4 text-sm text-slate-500">{t("propertyManagement.mediaHelp")}</p>
          <div className="grid gap-3 sm:grid-cols-2"><Field label={t("propertyManagement.addAttachments")}><input type="file" multiple accept="image/png,image/jpeg,image/webp,.pdf,.txt,.doc,.docx" onChange={uploadAttachments} disabled={uploading || busy} /></Field><Field label={t("propertyManagement.recordTour")}><input type="file" accept="video/mp4,video/webm,video/quicktime" capture="environment" onChange={uploadAttachments} disabled={uploading || busy} /></Field></div>
          <Field label={t("propertyManagement.add3DModel")}><input type="file" accept=".glb,model/gltf-binary" onChange={uploadSceneFile} disabled={sceneUploading || busy} /></Field>
          {sceneUploading && <p className="mt-3 text-sm text-slate-500">{t("propertyManagement.sceneUploading")}</p>}
          {editing.scene?.id && <div className="mt-3 flex items-center justify-between gap-3 rounded-xl border p-3"><div><p className="font-medium">{t("propertyManagement.sceneReady")}</p><p className="text-xs text-slate-500">{editing.scene.name} · {Math.round(editing.scene.size / 1024 / 1024)} MB</p></div><button type="button" className="text-sm text-red-600 underline" onClick={removeSceneAsset}>{t("propertyManagement.remove")}</button></div>}
          {uploading && <p className="mt-3 text-sm text-slate-500">{t("propertyManagement.uploadingMedia")}</p>}
          {fileError && <p role="alert" className="mt-3 text-sm text-red-600">{fileError}</p>}
          {(editing.attachments || []).length ? <div className="mt-4 grid gap-3 sm:grid-cols-2">{editing.attachments.map((file) => <div key={file.id} className="flex min-w-0 items-center gap-3 rounded-xl border p-3 dark:border-slate-700">{file.type.startsWith("image/") && photoUrls[file.id] ? <img src={photoUrls[file.id]} alt={file.name} className="h-20 w-24 shrink-0 rounded-lg object-cover" /> : file.type.startsWith("video/") && photoUrls[file.id] ? <video src={photoUrls[file.id]} controls className="h-20 w-24 shrink-0 rounded-lg object-cover" /> : <div className="flex h-20 w-24 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-xs dark:bg-slate-800">{file.type.startsWith("video/") ? t("propertyManagement.video") : file.type.startsWith("image/") ? t("propertyManagement.photo") : t("propertyManagement.document")}</div>}<div className="min-w-0 flex-1"><p className="break-all text-sm">{file.name}</p><div className="mt-2 flex gap-3 text-sm"><button type="button" className="underline" onClick={() => downloadAttachment(file)}>{t("propertyManagement.open")}</button><button type="button" className="text-red-600 underline" onClick={() => removeAttachment(file)}>{t("propertyManagement.remove")}</button></div></div></div>)}</div> : <p className="mt-3 text-sm text-slate-500">{t("propertyManagement.noMedia")}</p>}
        </Card>
      )}

      {!creating && !editing && !showNews && <Card title={showArchived ? "Buscar captação arquivada" : "Encontrar um imóvel"}>
        <div className="grid gap-3 md:grid-cols-3">
          <Field label={t("propertyManagement.searchPlaceholder")}><input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder={t("propertyManagement.searchHelp")} /></Field>
          <Field label={t("propertyManagement.purpose")}><select value={purposeFilter} onChange={(event) => setPurposeFilter(event.target.value)}><option value="all">{t("propertyManagement.all")}</option><option value="sale">Venda</option><option value="rent">Locação</option><option value="both">{t("propertyManagement.saleRent")}</option></select></Field>
          <Field label={t("propertyManagement.acquisitionStage")}><select value={stageFilter} onChange={(event) => setStageFilter(event.target.value)}><option value="all">{t("propertyManagement.allStages")}</option>{ACQUISITION_STAGES.map(([value]) => <option key={value} value={value}>{stageLabel(value)}</option>)}</select></Field>
        </div>
      </Card>}

      {!creating && !editing && !showNews && (visible.length === 0 ? <Card><div className="py-8 text-center"><p className="font-semibold">{showArchived ? t("propertyManagement.noneArchived") : t("propertyManagement.noneFound")}</p><p className="mt-1 text-sm text-slate-500">{showArchived ? t("propertyManagement.restoreHelp") : t("propertyManagement.filterHelp")}</p><div className="mt-4">{!showArchived && <Button onClick={startCreate}>{t("propertyManagement.capture")}</Button>}</div></div></Card> : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {visible.map((item) => (
            <Card key={item.id}>
              <PropertyCover tenantId={tenantId} property={item} />
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0"><p className="text-xs font-semibold uppercase tracking-wide text-slate-400">{item.code || "CAPTAÇÃO"}</p><h3 className="mt-1 line-clamp-2 font-semibold">{item.title || t("propertyManagement.titleMissing")}</h3><p className="mt-1 text-sm text-slate-500">{[item.neighborhood, item.city, item.state].filter(Boolean).join(" · ") || t("propertyManagement.locationUnknown")}</p>
                  {item.isDraft && <span className="mt-2 inline-flex rounded-full bg-amber-100 px-2 py-1 text-xs font-semibold text-amber-800 dark:bg-amber-950 dark:text-amber-200">Rascunho · continuar depois</span>}</div>
                <span className="shrink-0 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200">{purposeLabel(item.purpose)}</span>
              </div>
              <div className="my-4 space-y-1 border-y border-slate-100 py-3 text-sm dark:border-slate-700">
                {item.salePrice > 0 && <p><span className="text-slate-500">{t("propertyManagement.sale")}:</span> <b>{money(item.salePrice)}</b></p>}
                {item.rentPrice > 0 && <p><span className="text-slate-500">{t("propertyManagement.rent")}:</span> <b>{money(item.rentPrice)} / mês</b></p>}
                {item.marketValue > 0 && <p><span className="text-slate-500">{t("propertyManagement.marketValue")}:</span> {money(item.marketValue)}</p>}
                <p><span className="text-slate-500">{t("propertyManagement.ownerName")}:</span> {item.ownerName || t("propertyManagement.notInformed")}</p>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div><span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-medium dark:bg-slate-800">{item.isDraft ? t("propertyManagement.draft") : stageLabel(item.acquisitionStage)}</span><p className="mt-2 text-xs text-slate-500">{item.attachments?.length || 0} {t("propertyManagement.fileCount", { count: item.attachments?.length || 0 })} · {item.area ? item.area + " m²" : t("propertyManagement.areaUnknown")}</p></div>
                <div className="flex flex-wrap gap-2"><Button type="button" secondary onClick={() => startEdit(item)}>{t("propertyManagement.open")}</Button><Button type="button" secondary onClick={() => run("property", { id: item.id, archived: !item.archived })}>{item.archived ? "Restaurar na carteira" : "Arquivar"}</Button></div>
              </div>
            </Card>
          ))}
        </div>
      ))}

      {showNews && <Card title={t("propertyManagement.sitePublications")}>
        <p className="text-sm text-slate-500">Notícias, comunicados e novidades da imobiliária. Mantenha este conteúdo atualizado para os visitantes do site.</p>
        <form onSubmit={saveNews} className="mt-4 space-y-4">
          {newsItems.length === 0 && <p className="rounded-xl bg-slate-50 p-4 text-sm text-slate-500 dark:bg-slate-800">Nenhuma notícia cadastrada.</p>}
          {newsItems.map((item, index) => <fieldset key={index} className="grid gap-3 rounded-xl border p-4 sm:grid-cols-2"><legend className="px-2">Notícia {t("propertyManagement.newsNumber", { number: index + 1 })}</legend><Field label={t("propertyManagement.date")}><input type="date" value={item.date || ""} onChange={(event) => updateNews(index, "date", event.target.value)} required /></Field><Field label={t("propertyManagement.title")}><input value={item.title || ""} maxLength={120} onChange={(event) => updateNews(index, "title", event.target.value)} required /></Field><Field label="Imagem HTTPS (opcional)"><input type="url" value={item.image || ""} onChange={(event) => updateNews(index, "image", event.target.value)} placeholder="https://..." /></Field><Field label={t("propertyManagement.newsContent")}><textarea rows="4" value={item.body || ""} maxLength={3000} onChange={(event) => updateNews(index, "body", event.target.value)} required /></Field><label className="flex items-center gap-2 text-sm"><input className="w-auto" type="checkbox" checked={item.enabled === true} onChange={(event) => updateNews(index, "enabled", event.target.checked)} />{t("propertyManagement.publishSite")}</label><button type="button" className="text-left text-sm underline" onClick={() => setNewsItems((items) => items.filter((_, i) => i !== index))}>{t("propertyManagement.removeNews")}</button></fieldset>)}
          <div className="flex flex-wrap gap-2"><Button type="button" secondary disabled={newsItems.length >= 30} onClick={() => setNewsItems((items) => [...items, { title: "", body: "", date: new Date().toLocaleDateString("en-CA"), image: "", enabled: false }])}>{t("propertyManagement.addNews")}</Button><Button disabled={busy}>{busy ? t("propertyManagement.saving") : t("propertyManagement.saveNews")}</Button></div>
        </form>
      </Card>}
    </div>
  );
}

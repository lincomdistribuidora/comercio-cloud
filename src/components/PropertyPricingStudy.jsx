import { useTranslation } from "react-i18next";
import { Button, Field } from "./ui";
import { calculatePropertyPricing, defaultPropertyAreaBasis, PROPERTY_PRICING_MAX_SAMPLES } from "../domain/propertyPricing";

const PROPERTY_TYPES = ["house", "apartment", "land", "lot", "commercial", "rural", "other"];
const currency = value => Number(value || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

export function PropertyPricingStudy({ value, targetArea, targetPropertyType = "apartment", targetLocation = "", onChange, onApply }) {
  const { t } = useTranslation();
  const fallback = { propertyType: targetPropertyType, areaBasis: defaultPropertyAreaBasis(targetPropertyType), location: targetLocation, finishStandard: "unknown", flooring: "unknown", condition: "unknown" };
  const study = value || { subject: fallback, samples: [] };
  const subject = { ...fallback, ...(study.subject || {}), propertyType: targetPropertyType, location: study.subject?.location || targetLocation };
  const samples = Array.from({ length: PROPERTY_PRICING_MAX_SAMPLES }, (_, index) => study.samples?.[index] || {
    propertyType: subject.propertyType, areaBasis: subject.areaBasis, location: "", area: "", price: "", source: "", observedDate: "", status: "asking", finishStandard: "unknown", flooring: "unknown", condition: "unknown",
  });
  const area = subject.areaBasis === "land" ? (targetPropertyType === "land" || targetPropertyType === "lot" ? (targetArea.built || "") : (targetArea.land || "")) : (targetArea.built || "");
  const result = calculatePropertyPricing(area, samples, subject);

  function updateSubject(key, nextValue) {
    const nextSubject = { ...subject, [key]: nextValue };
    onChange({ method: "orbita-comparative-median-v2", subject: { ...nextSubject, propertyType: targetPropertyType }, samples });
  }
  function update(index, key, nextValue) {
    const next = samples.map((sample, sampleIndex) => sampleIndex === index ? { ...sample, [key]: nextValue } : sample);
    if (key === "propertyType") next[index].areaBasis = defaultPropertyAreaBasis(nextValue);
    onChange({ method: "orbita-comparative-median-v2", subject: { ...subject, propertyType: targetPropertyType }, samples: next });
  }
  const valueField = (labelKey, stateKey, choices) => <Field label={t("propertyManagement.pricingStudy." + labelKey)}><select value={stateKey} onChange={event => updateSubject(labelKey === "standard" ? "finishStandard" : labelKey === "flooring" ? "flooring" : "condition", event.target.value)}>{choices.map(([key, textKey]) => <option key={key} value={key}>{t("propertyManagement.pricingStudy." + textKey)}</option>)}</select></Field>;
  const subjectAreaLabel = subject.areaBasis === "land" ? "areaLand" : "areaBuilt";

  return <section className="rounded-2xl border border-cyan-200/40 bg-cyan-50/60 p-4 dark:border-cyan-900 dark:bg-cyan-950/20 sm:p-5">
    <div className="max-w-4xl"><p className="text-xs font-bold uppercase tracking-wide text-cyan-800 dark:text-cyan-200">{t("propertyManagement.pricingStudy.eyebrow")}</p><h3 className="mt-1 text-lg font-semibold">{t("propertyManagement.pricingStudy.title")}</h3><p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">{t("propertyManagement.pricingStudy.description")}</p></div>
    <fieldset className="mt-4 grid gap-3 rounded-xl border border-cyan-200 bg-white p-3 dark:border-slate-700 dark:bg-slate-900 sm:grid-cols-2 lg:grid-cols-4">
      <legend className="px-2 text-sm font-semibold">{t("propertyManagement.pricingStudy.target")}</legend>
      
      <Field label={t("propertyManagement.pricingStudy.areaBasis")}><select value={subject.areaBasis} onChange={event => updateSubject("areaBasis", event.target.value)}><option value="built">{t("propertyManagement.pricingStudy.areaBuilt")}</option><option value="land">{t("propertyManagement.pricingStudy.areaLand")}</option></select></Field>
      <Field label={t("propertyManagement.pricingStudy.location")}><input value={subject.location} maxLength={160} onChange={event => updateSubject("location", event.target.value)} placeholder={t("propertyManagement.pricingStudy.locationPlaceholder")} /></Field>
      {valueField("standard", subject.finishStandard, [["basic", "standardBasic"], ["standard", "standardStandard"], ["high", "standardHigh"], ["unknown", "unknown"]])}
      {valueField("flooring", subject.flooring, [["ceramic", "ceramic"], ["porcelain", "porcelain"], ["wood", "wood"], ["vinyl", "vinyl"], ["stone", "stone"], ["other", "other"], ["unknown", "unknown"]])}
      {valueField("condition", subject.condition, [["new", "conditionNew"], ["good", "conditionGood"], ["renovation", "conditionRenovation"], ["unknown", "unknown"]])}
      <div className="self-end rounded-lg bg-cyan-50 p-3 text-xs text-slate-600 dark:bg-slate-800 dark:text-slate-300">{t("propertyManagement.pricingStudy.subjectAreaHelp", { area: area || "—", basis: t("propertyManagement.pricingStudy." + subjectAreaLabel) })} · {t("propertyManagement.pricingStudy." + subjectAreaLabel)}</div>
    </fieldset>
    <div className="mt-4 space-y-3">
      {samples.map((sample, index) => <fieldset key={index} className="grid gap-3 rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-700 dark:bg-slate-900 sm:grid-cols-2 lg:grid-cols-4">
        <legend className="px-2 text-sm font-semibold">{t("propertyManagement.pricingStudy.sample", { number: index + 1 })}</legend>
        <Field label={t("propertyManagement.propertyType")}><select value={sample.propertyType} onChange={event => update(index, "propertyType", event.target.value)}>{PROPERTY_TYPES.map(type => <option key={type} value={type}>{t("propertyManagement.types." + type)}</option>)}</select></Field>
        <Field label={t("propertyManagement.pricingStudy.areaBasis")}><select value={sample.areaBasis} onChange={event => update(index, "areaBasis", event.target.value)}><option value="built">{t("propertyManagement.pricingStudy.areaBuilt")}</option><option value="land">{t("propertyManagement.pricingStudy.areaLand")}</option></select></Field>
        <Field label={t("propertyManagement.pricingStudy.location")}><input value={sample.location} maxLength={160} onChange={event => update(index, "location", event.target.value)} placeholder={t("propertyManagement.pricingStudy.locationPlaceholder")} /></Field>
        <Field label={t("propertyManagement.pricingStudy.area")}><input type="number" min="0" step="0.01" value={sample.area} onChange={event => update(index, "area", event.target.value)} /></Field>
        <Field label={t("propertyManagement.pricingStudy.price")}><input type="number" min="0" step="0.01" value={sample.price} onChange={event => update(index, "price", event.target.value)} /></Field>
        <Field label={t("propertyManagement.pricingStudy.standard")}><select value={sample.finishStandard || "unknown"} onChange={event => update(index, "finishStandard", event.target.value)}>{[["basic", "standardBasic"], ["standard", "standardStandard"], ["high", "standardHigh"], ["unknown", "unknown"]].map(([key, textKey]) => <option key={key} value={key}>{t("propertyManagement.pricingStudy." + textKey)}</option>)}</select></Field>
        <Field label={t("propertyManagement.pricingStudy.flooring")}><select value={sample.flooring || "unknown"} onChange={event => update(index, "flooring", event.target.value)}>{[["ceramic", "ceramic"], ["porcelain", "porcelain"], ["wood", "wood"], ["vinyl", "vinyl"], ["stone", "stone"], ["other", "other"], ["unknown", "unknown"]].map(([key, textKey]) => <option key={key} value={key}>{t("propertyManagement.pricingStudy." + textKey)}</option>)}</select></Field>
        <Field label={t("propertyManagement.pricingStudy.condition")}><select value={sample.condition || "unknown"} onChange={event => update(index, "condition", event.target.value)}>{[["new", "conditionNew"], ["good", "conditionGood"], ["renovation", "conditionRenovation"], ["unknown", "unknown"]].map(([key, textKey]) => <option key={key} value={key}>{t("propertyManagement.pricingStudy." + textKey)}</option>)}</select></Field>
        <Field label={t("propertyManagement.pricingStudy.status")}><select value={sample.status} onChange={event => update(index, "status", event.target.value)}><option value="asking">{t("propertyManagement.pricingStudy.asking")}</option><option value="sold">{t("propertyManagement.pricingStudy.sold")}</option></select></Field>
        <Field label={t("propertyManagement.pricingStudy.date")}><input type="date" value={sample.observedDate} onChange={event => update(index, "observedDate", event.target.value)} /></Field>
        <div className="sm:col-span-2"><Field label={t("propertyManagement.pricingStudy.source")}><input value={sample.source} maxLength={300} onChange={event => update(index, "source", event.target.value)} placeholder={t("propertyManagement.pricingStudy.sourcePlaceholder")} /></Field></div>
      </fieldset>)}
    </div>
    {result.ready ? <div className="mt-5">
      <div className="flex flex-wrap items-center justify-between gap-2"><h4 className="font-semibold">{t("propertyManagement.pricingStudy.resultTitle")}</h4><span className="text-xs text-slate-500">{t("propertyManagement.pricingStudy.resultMeta", { count: result.sampleCount, unit: currency(result.medianPerSquareMeter) })}</span></div>
      <div className="mt-3 grid gap-3 md:grid-cols-3">{[["competitive", result.competitiveValue], ["market", result.marketValue], ["optimistic", result.optimisticValue]].map(([key, amount]) => <article key={key} className={"rounded-xl border bg-white p-4 dark:bg-slate-900 " + (key === "market" ? "border-cyan-400 shadow-sm" : "border-slate-200 dark:border-slate-700")}><p className="text-sm font-medium">{t("propertyManagement.pricingStudy." + key)}</p><p className="mt-2 text-xl font-bold tabular-nums">{currency(amount)}</p><Button type="button" secondary className="mt-3 w-full" onClick={() => onApply(amount)}>{t("propertyManagement.pricingStudy.apply")}</Button></article>)}</div>
      {result.similarity?.length > 0 && <p className="mt-3 text-xs text-slate-600 dark:text-slate-300">{t("propertyManagement.pricingStudy.matchingDetails", { count: result.similarity.filter(item => item.score >= 65).length })}</p>}
    </div> : <p className="mt-4 rounded-xl border border-dashed border-slate-300 p-3 text-sm text-slate-600 dark:border-slate-700 dark:text-slate-300">{t("propertyManagement.pricingStudy.needMore", { count: result.sampleCount })}</p>}
    <p className="mt-4 text-xs leading-relaxed text-slate-500">{t("propertyManagement.pricingStudy.disclaimer")}</p>
  </section>;
}

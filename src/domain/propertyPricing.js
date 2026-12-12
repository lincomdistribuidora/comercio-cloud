export const PROPERTY_PRICING_MAX_SAMPLES = 5;
export const PROPERTY_PRICING_MIN_SAMPLES = 3;

const propertyTypes = ["house", "apartment", "land", "lot", "commercial", "rural", "other"];
const areaBases = ["built", "land"];
const finishStandards = ["basic", "standard", "high"];
const flooringTypes = ["ceramic", "porcelain", "wood", "vinyl", "stone", "other", "unknown"];
const conditions = ["new", "good", "renovation", "unknown"];

export function defaultPropertyAreaBasis(propertyType) {
  return ["land", "lot"].includes(propertyType) ? "land" : "built";
}

function blankSample(propertyType = "apartment") {
  return {
    propertyType,
    areaBasis: defaultPropertyAreaBasis(propertyType),
    location: "",
    area: "",
    price: "",
    source: "",
    observedDate: "",
    status: "asking",
    finishStandard: "unknown",
    flooring: "unknown",
    condition: "unknown",
  };
}

export function emptyPropertyPricingStudy(propertyType = "apartment", location = "") {
  return {
    method: "orbita-comparative-median-v2",
    subject: {
      propertyType,
      areaBasis: defaultPropertyAreaBasis(propertyType),
      location,
      finishStandard: "unknown",
      flooring: "unknown",
      condition: "unknown",
    },
    samples: Array.from({ length: PROPERTY_PRICING_MAX_SAMPLES }, () => blankSample(propertyType)),
  };
}

export function propertyPricingStudyForEditor(study, propertyType = "apartment", location = "") {
  const empty = emptyPropertyPricingStudy(propertyType, location);
  const source = Array.isArray(study?.samples) ? study.samples.slice(0, PROPERTY_PRICING_MAX_SAMPLES) : [];
  const savedSubject = study?.subject || {};
  empty.method = "orbita-comparative-median-v2";
  empty.subject = {
    propertyType: propertyTypes.includes(savedSubject.propertyType) ? savedSubject.propertyType : propertyType,
    areaBasis: areaBases.includes(savedSubject.areaBasis) ? savedSubject.areaBasis : defaultPropertyAreaBasis(propertyType),
    location: savedSubject.location || location,
    finishStandard: finishStandards.includes(savedSubject.finishStandard) ? savedSubject.finishStandard : "unknown",
    flooring: flooringTypes.includes(savedSubject.flooring) ? savedSubject.flooring : "unknown",
    condition: conditions.includes(savedSubject.condition) ? savedSubject.condition : "unknown",
  };
  empty.samples = empty.samples.map((blank, index) => {
    const sample = source[index];
    if (!sample) return blank;
    const sampleType = propertyTypes.includes(sample.propertyType) ? sample.propertyType : propertyType;
    return {
      ...blank,
      propertyType: sampleType,
      areaBasis: areaBases.includes(sample.areaBasis) ? sample.areaBasis : defaultPropertyAreaBasis(sampleType),
      location: sample.location || "",
      area: sample.area == null ? "" : String(sample.area),
      price: sample.priceCents == null ? (sample.price == null ? "" : String(sample.price)) : String(Number(sample.priceCents) / 100),
      source: sample.source || "",
      observedDate: sample.observedDate || "",
      status: sample.status || "asking",
      finishStandard: finishStandards.includes(sample.finishStandard) ? sample.finishStandard : "unknown",
      flooring: flooringTypes.includes(sample.flooring) ? sample.flooring : "unknown",
      condition: conditions.includes(sample.condition) ? sample.condition : "unknown",
    };
  });
  return empty;
}

function normalize(value) {
  return String(value || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().toLocaleLowerCase();
}

export function propertyComparableSimilarity(subject, sample) {
  let score = 0;
  if (subject?.propertyType && sample?.propertyType === subject.propertyType) score += 30;
  if (subject?.areaBasis && sample?.areaBasis === subject.areaBasis) score += 20;
  if (subject?.location && sample?.location && normalize(subject.location) === normalize(sample.location)) score += 25;
  if (subject?.finishStandard !== "unknown" && sample?.finishStandard === subject.finishStandard) score += 10;
  if (subject?.flooring !== "unknown" && sample?.flooring === subject.flooring) score += 10;
  if (subject?.condition !== "unknown" && sample?.condition === subject.condition) score += 5;
  return score;
}

export function calculatePropertyPricing(area, samples = [], subject = {}) {
  const targetArea = Number(area);
  const subjectType = propertyTypes.includes(subject.propertyType) ? subject.propertyType : "";
  const subjectBasis = areaBases.includes(subject.areaBasis) ? subject.areaBasis : "";
  const eligible = samples
    .map(sample => {
      const sampleArea = Number(sample.area);
      const price = Number(sample.price);
      const valid = sampleArea > 0 && price > 0 && Number.isFinite(sampleArea) && Number.isFinite(price);
      const matches = (!subjectType || sample.propertyType === subjectType) && (!subjectBasis || sample.areaBasis === subjectBasis);
      return { sample, valid, matches, similarity: propertyComparableSimilarity(subject, sample), unitPrice: valid ? price / sampleArea : 0 };
    })
    .filter(item => item.valid && item.matches);
  const prices = eligible.map(item => item.unitPrice).sort((left, right) => left - right);
  if (!Number.isFinite(targetArea) || targetArea <= 0 || prices.length < PROPERTY_PRICING_MIN_SAMPLES) {
    return { ready: false, sampleCount: prices.length, ignoredCount: samples.filter(sample => Number(sample.area) > 0 && Number(sample.price) > 0 && subjectType && sample.propertyType !== subjectType).length, similarity: eligible.map(({ sample, similarity }) => ({ location: sample.location, score: similarity })) };
  }
  const middle = Math.floor(prices.length / 2);
  const medianPerSquareMeter = prices.length % 2 ? prices[middle] : (prices[middle - 1] + prices[middle]) / 2;
  const marketValue = Math.round(medianPerSquareMeter * targetArea * 100) / 100;
  return {
    ready: true,
    sampleCount: prices.length,
    medianPerSquareMeter: Math.round(medianPerSquareMeter * 100) / 100,
    competitiveValue: Math.round(marketValue * 0.95 * 100) / 100,
    marketValue,
    optimisticValue: Math.round(marketValue * 1.05 * 100) / 100,
    similarity: eligible.map(({ sample, similarity }) => ({ location: sample.location, score: similarity })),
  };
}

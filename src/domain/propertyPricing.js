export const PROPERTY_PRICING_MAX_SAMPLES = 5;
export const PROPERTY_PRICING_MIN_SAMPLES = 3;

export function emptyPropertyPricingStudy() {
  return {
    method: "orbita-comparative-median-v1",
    samples: Array.from({ length: PROPERTY_PRICING_MAX_SAMPLES }, () => ({
      propertyType: "apartment",
      location: "",
      area: "",
      price: "",
      source: "",
      observedDate: "",
      status: "asking",
    })),
  };
}

export function propertyPricingStudyForEditor(study) {
  const empty = emptyPropertyPricingStudy();
  const source = Array.isArray(study?.samples) ? study.samples.slice(0, PROPERTY_PRICING_MAX_SAMPLES) : [];
  empty.samples = empty.samples.map((blank, index) => {
    const sample = source[index];
    if (!sample) return blank;
    return {
      propertyType: sample.propertyType || "apartment",
      location: sample.location || "",
      area: sample.area == null ? "" : String(sample.area),
      price: sample.priceCents == null ? "" : String(Number(sample.priceCents) / 100),
      source: sample.source || "",
      observedDate: sample.observedDate || "",
      status: sample.status || "asking",
    };
  });
  return empty;
}

export function calculatePropertyPricing(area, samples = []) {
  const targetArea = Number(area);
  const comparablePrices = samples
    .map(sample => {
      const sampleArea = Number(sample.area);
      const price = Number(sample.price);
      return sampleArea > 0 && price > 0 && Number.isFinite(sampleArea) && Number.isFinite(price)
        ? price / sampleArea
        : null;
    })
    .filter(value => value != null)
    .sort((left, right) => left - right);

  if (!Number.isFinite(targetArea) || targetArea <= 0 || comparablePrices.length < PROPERTY_PRICING_MIN_SAMPLES) {
    return { ready: false, sampleCount: comparablePrices.length };
  }

  const middle = Math.floor(comparablePrices.length / 2);
  const medianPerSquareMeter = comparablePrices.length % 2
    ? comparablePrices[middle]
    : (comparablePrices[middle - 1] + comparablePrices[middle]) / 2;
  const marketValue = Math.round(medianPerSquareMeter * targetArea * 100) / 100;
  return {
    ready: true,
    sampleCount: comparablePrices.length,
    medianPerSquareMeter: Math.round(medianPerSquareMeter * 100) / 100,
    competitiveValue: Math.round(marketValue * 0.95 * 100) / 100,
    marketValue,
    optimisticValue: Math.round(marketValue * 1.05 * 100) / 100,
  };
}

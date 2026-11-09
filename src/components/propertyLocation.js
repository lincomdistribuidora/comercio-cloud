const BRAZILIAN_STATE_CODES = {
  "acre": "AC",
  "alagoas": "AL",
  "amapa": "AP",
  "amazonas": "AM",
  "bahia": "BA",
  "ceara": "CE",
  "distrito federal": "DF",
  "espirito santo": "ES",
  "goias": "GO",
  "maranhao": "MA",
  "mato grosso": "MT",
  "mato grosso do sul": "MS",
  "minas gerais": "MG",
  "para": "PA",
  "paraiba": "PB",
  "parana": "PR",
  "pernambuco": "PE",
  "piaui": "PI",
  "rio de janeiro": "RJ",
  "rio grande do norte": "RN",
  "rio grande do sul": "RS",
  "rondonia": "RO",
  "roraima": "RR",
  "santa catarina": "SC",
  "sao paulo": "SP",
  "sergipe": "SE",
  "tocantins": "TO",
};

function normalizeText(value) {
  return String(value || "").normalize("NFD").replace(/[\\u0300-\\u036f]/g, "").trim().toLocaleLowerCase("pt-BR");
}

function normalizeStateCode(address) {
  const rawCode = address.state_code || address["ISO3166-2-lvl4"] || address["ISO3166-2-lvl3"] || "";
  const code = String(rawCode).toUpperCase().match(/(?:BR-)?([A-Z]{2})$/)?.[1];
  if (code) return code;
  return BRAZILIAN_STATE_CODES[normalizeText(address.state)] || "";
}

export function normalizeReverseGeocodeAddress(data = {}) {
  const address = data.address || {};
  const result = {
    street: address.road || address.pedestrian || address.residential || address.footway || "",
    number: address.house_number || "",
    neighborhood: address.suburb || address.neighbourhood || address.quarter || address.city_district || "",
    // A divisão administrativa municipal tem prioridade sobre localidades/bairros.
    city: address.city || address.municipality || address.town || address.county || address.village || "",
    state: normalizeStateCode(address),
    postalCode: address.postcode || "",
  };
  return Object.fromEntries(Object.entries(result).filter(([, value]) => String(value || "").trim()));
}

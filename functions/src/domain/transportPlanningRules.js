import { createHash } from "node:crypto";

export const digest = (value) => createHash("sha256").update(value).digest("hex");
export function isoDate(value, { optional = false } = {}) {
  if (optional && value === "") return "";
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) throw new Error("Informe uma data válida.");
  const date = new Date(value + "T00:00:00Z");
  if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0,10) !== value) throw new Error("Informe uma data válida.");
  return value;
}
function text(value, max, field, optional = false) {
  if (optional && (value === undefined || value === "")) return "";
  if (typeof value !== "string" || !value.trim() || value.length > max || /\p{Cc}/u.test(value)) throw new Error("Campo inválido: " + field);
  return value.trim();
}
function point(value) {
  if (typeof value !== "string" || value.length > 60 || !/^-?\d+(?:\.\d+)?,-?\d+(?:\.\d+)?$/.test(value)) throw new Error("Coordenada inválida.");
  const [lon, lat] = value.split(",").map(Number);
  if (!Number.isFinite(lon) || !Number.isFinite(lat) || Math.abs(lon)>180 || Math.abs(lat)>90) throw new Error("Coordenada fora do intervalo.");
  return lon + "," + lat;
}
export function prepareItinerary(input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) throw new Error("Itinerário inválido.");
  const lineCode = text(input.lineCode, 80, "linha");
  const itineraryCode = text(input.itineraryCode, 80, "itinerário");
  const startDate = isoDate(input.startDate, { optional: true }), endDate = isoDate(input.endDate, { optional: true });
  if (startDate && endDate && startDate >= endDate) throw new Error("O fim da vigência deve ser posterior ao início.");
  if (!Array.isArray(input.coordinates) || input.coordinates.length < 2 || input.coordinates.length > 10000) throw new Error("Trajeto deve conter de 2 a 10.000 coordenadas.");
  const coords = input.coordinates.map(point).join(" ");
  if (Buffer.byteLength(coords) > 700000) throw new Error("Trajeto muito grande.");
  const geometryId = digest(coords);
  const id = digest(JSON.stringify([lineCode, itineraryCode, startDate]));
  return { id, geometryId, coords, metadata: { lineCode, itineraryCode, startDate, endDate, geometryId, coordinateCount: input.coordinates.length, initialPoint: point(input.initialPoint), finalPoint: point(input.finalPoint), source: "pontual", openEnd: !endDate } };
}
export function itineraryDecision(previous, next) {
  if (!previous) return "create";
  if (previous.geometryId !== next.geometryId || previous.initialPoint !== next.initialPoint || previous.finalPoint !== next.finalPoint) return "conflict";
  if (previous.endDate === next.endDate) return "skip";
  if (!previous.endDate && next.endDate) return "close";
  if (previous.endDate && !next.endDate) return "skip"; // exportação histórica desatualizada não reabre vigência
  return "conflict";
}
function numeric(value, field, min, max, integer = false, optional = false) {
  if (optional && (value === null || value === undefined || value === "")) return null;
  if (typeof value !== "number" || !Number.isFinite(value) || value < min || value > max || (integer && !Number.isInteger(value))) throw new Error("Valor inválido: " + field);
  return value;
}
export function prepareWorkRule(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) throw new Error("Configuração inválida.");
  return {
    effectiveDate: isoDate(raw.effectiveDate),
    normalMinutes: numeric(raw.normalMinutes, "jornada normal (minutos)", 1, 1440, true),
    overtimeDailyMinutes: numeric(raw.overtimeDailyMinutes, "limite diário de hora extra", 0, 1440, true, true),
    overtimeMonthlyMinutes: numeric(raw.overtimeMonthlyMinutes, "limite mensal de hora extra", 0, 44640, true, true),
    overtimePercent: numeric(raw.overtimePercent, "adicional de hora extra", 0, 1000, false, true),
    overtimeSpecialPercent: numeric(raw.overtimeSpecialPercent, "adicional especial", 0, 1000, false, true),
    monthlyHours: numeric(raw.monthlyHours, "divisor mensal (horas)", 1, 744, false, true),
    driverSalary: numeric(raw.driverSalary, "salário-base motorista", 0, 1000000, false, true),
    collectorSalary: numeric(raw.collectorSalary, "salário-base cobrador", 0, 1000000, false, true),
    currency: "BRL",
    circularTripWeight: numeric(raw.circularTripWeight, "peso viagem circular", 0, 10),
    directionTripWeight: numeric(raw.directionTripWeight, "peso trecho ida/volta", 0, 10),
    fullThreshold: numeric(raw.fullThreshold, "mínimo Pleno", 0, 100, true),
    reference: text(raw.reference, 500, "referência das regras", true),
  };
}
export function equivalentTrips(circular, directional, rule) {
  if (!Number.isSafeInteger(circular) || !Number.isSafeInteger(directional) || circular < 0 || directional < 0) throw new Error("Quantidade de viagens inválida.");
  return circular * rule.circularTripWeight + directional * rule.directionTripWeight;
}
export const TRANSPORT_EMPLOYEE_ROLES = new Set(["driver", "collector", "inspector", "dispatcher", "maintenance", "planner", "scheduler", "monitor", "legal", "manager", "seller"]);
export function prepareImportedEmployee(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) throw new Error("Colaborador inválido.");
  const employeeCode = text(raw.employeeCode, 80, "matrícula");
  const name = text(raw.name, 160, "nome");
  if (!TRANSPORT_EMPLOYEE_ROLES.has(raw.role)) throw new Error("Função não reconhecida para a matrícula " + employeeCode);
  const out = { employeeCode, name, role: raw.role };
  if (raw.phone !== undefined) out.phone = text(raw.phone, 80, "telefone", true);
  if (raw.email !== undefined) {
    out.email = text(raw.email, 200, "e-mail", true).toLowerCase();
    if (out.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(out.email)) throw new Error("E-mail inválido.");
  }
  if (raw.active !== undefined) {
    if (typeof raw.active !== "boolean") throw new Error("Situação ativa inválida.");
    out.active = raw.active;
  }
  return out;
}

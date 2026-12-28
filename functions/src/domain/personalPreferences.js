const GENDERS = new Set(["", "female", "male", "other", "prefer_not"]);
export const EMPTY_PREFERENCES = Object.freeze({birthDate:"", gender:"", colors:[], consent:false});
export function validatePersonalPreferences(value = {}, today = new Date().toISOString().slice(0,10)) {
  const birthDate = value.birthDate ?? "";
  if (typeof birthDate !== "string" || (birthDate && (!/^\d{4}-\d{2}-\d{2}$/.test(birthDate) || birthDate < "1900-01-01" || birthDate > today || !Number.isFinite(Date.parse(birthDate+"T00:00:00Z")) || new Date(birthDate+"T00:00:00Z").toISOString().slice(0,10) !== birthDate))) throw Error("Data de nascimento inválida.");
  const gender = value.gender ?? "";
  if (!GENDERS.has(gender)) throw Error("Opção de gênero inválida.");
  const colors = value.colors ?? [];
  if (!Array.isArray(colors) || colors.length > 5 || colors.some(c => typeof c !== "string" || !/^#[0-9a-f]{6}$/i.test(c))) throw Error("Selecione até cinco cores válidas.");
  const hasData = Boolean(birthDate || gender || colors.length);
  if (hasData && value.consent !== true) throw Error("Autorize o uso opcional das preferências antes de salvar.");
  return {birthDate, gender, colors:[...new Set(colors.map(c => c.toLowerCase()))], consent:hasData && value.consent === true};
}
export function aggregatePreferences(rows, today = new Date().toISOString().slice(0,10), threshold = 5) {
  const ages = {}, genders = {}, colors = {};
  const increment = (target, key) => { target[key] = (target[key] || 0) + 1; };
  let participants = 0;
  for (const row of rows) {
    if (row.consent !== true) continue;
    participants++;
    if (row.birthDate) {
      const age = Number(today.slice(0,4)) - Number(row.birthDate.slice(0,4)) - Number(today.slice(5) < row.birthDate.slice(5));
      increment(ages, age < 18 ? "Até 17" : age < 30 ? "18–29" : age < 45 ? "30–44" : age < 60 ? "45–59" : "60+");
    }
    if (row.gender) increment(genders,row.gender);
    for (const color of new Set(row.colors || [])) increment(colors,color);
  }
  const visible = values => Object.fromEntries(Object.entries(values).filter(([,n]) => n >= threshold).sort((a,b) => b[1]-a[1]));
  return {participants:participants >= threshold ? participants : null, ages:visible(ages), genders:visible(genders), colors:visible(colors), threshold};
}

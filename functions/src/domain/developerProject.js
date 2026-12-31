const clean = (value, max) => typeof value === "string" ? value.trim().slice(0, max) : "";
function httpsUrl(value, githubOnly = false) {
  const raw = clean(value, 300);
  if (!raw) return "";
  let url;
  try { url = new URL(raw); } catch { throw Error("Informe um endereço HTTPS válido."); }
  if (url.protocol !== "https:" || url.username || url.password || url.search || url.hash ||
      (githubOnly && (url.hostname !== "github.com" || !/^\/[\w.-]+\/[\w.-]+\/?$/.test(url.pathname))))
    throw Error("Informe um endereço HTTPS sem credenciais ou parâmetros.");
  return url.href;
}
export function validateDeveloperProject(input) {
  const title = clean(input?.title, 100), segment = clean(input?.segment, 100), description = clean(input?.description, 1200);
  if (!title || !segment || !description) throw Error("Informe nome, segmento e descrição do projeto.");
  if (!["template","contribution"].includes(input.kind)) throw Error("Tipo de projeto inválido.");
  if (!["monthly","one_time","estimate"].includes(input.pricing)) throw Error("Modelo de preço inválido.");
  const priceCents = input.pricing === "estimate" ? null : input.priceCents;
  if (input.pricing !== "estimate" && (!Number.isSafeInteger(priceCents) || priceCents < 0 || priceCents > 100000000)) throw Error("Preço inválido.");
  if (!["orbita_standard","independent"].includes(input.model)) throw Error("Modelo de participação inválido.");
  const pool = input.model === "orbita_standard" ? 50 : 100;
  if (!Number.isInteger(input.developerPercent) || input.developerPercent < 0 || input.developerPercent > pool) throw Error("Participação inválida.");
  const published = input.published === true;
  const repositoryUrl = httpsUrl(input.repositoryUrl, true);
  const contactUrl = httpsUrl(input.contactUrl);
  if (input.kind === "contribution" && !repositoryUrl) throw Error("Informe o repositório alvo da contribuição.");
  if (published && (input.kind !== "template" || input.rightsConfirmed !== true || !contactUrl))
    throw Error("Só publique templates com autorização de comercialização e um contato público. Contribuições são propostas privadas.");
  return { title, segment, description, kind:input.kind, pricing:input.pricing, priceCents,
    model:input.model, developerPercent:input.developerPercent, collaboratorPercent:pool-input.developerPercent,
    bonusReservePercent: input.model === "orbita_standard" ? 20 : 0, operationPercent:input.model === "orbita_standard" ? 30 : 0,
    repositoryUrl, contactUrl, rightsConfirmed:input.rightsConfirmed === true, published };
}
export function publicDeveloperProject(id, project) {
  const {title,segment,description,pricing,priceCents,model,contactUrl} = project;
  return {id,title,segment,description,pricing,priceCents,model,contactUrl};
}

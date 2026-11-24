import { createHmac } from "node:crypto";
const numeric = (v) => /^\d{1,40}$/.test(String(v || ""));
const text = (v, n = 600) => String(v || "").slice(0, n);
function httpsUrl(v, hosts) {
  try {
    const u = new URL(v);
    return u.protocol === "https:" &&
      !u.username &&
      !u.password &&
      !u.port &&
      hosts.some((h) => u.hostname === h || u.hostname.endsWith("." + h))
      ? u.href
      : "";
  } catch {
    return "";
  }
}
export async function metaRequest(
  config,
  path,
  params = {},
  token = "",
  post = false,
) {
  const u = new URL(`https://graph.facebook.com/${config.version}/${path}`),
    values = { ...params };
  if (token) {
    values.appsecret_proof = createHmac("sha256", config.appSecret)
      .update(token)
      .digest("hex");
  }
  const options = {
    method: post ? "POST" : "GET",
    redirect: "error",
    signal: AbortSignal.timeout(10000),
  };
  options.headers = token ? { Authorization: `Bearer ${token}` } : {};
  if (post) {
    options.headers["Content-Type"] = "application/x-www-form-urlencoded";
    options.body = new URLSearchParams(values);
  } else u.search = new URLSearchParams(values).toString();
  let response;
  try {
    response = await fetch(u, options);
  } catch {
    throw Error("Meta indisponível. Tente novamente.");
  }
  let size = 0,
    chunks = [];
  for await (const chunk of response.body) {
    size += chunk.length;
    if (size > 2 * 1024 * 1024)
      throw Error("Resposta da Meta acima do limite.");
    chunks.push(Buffer.from(chunk));
  }
  let data;
  try {
    data = JSON.parse(Buffer.concat(chunks).toString());
  } catch {
    throw Error("Resposta inválida da Meta.");
  }
  if (!response.ok || data.error) {
    const e = Error(
      data.error?.code === 190
        ? "Autorização expirada ou revogada. Conecte novamente."
        : "A Meta não liberou esta consulta. Confira as permissões e a configuração do aplicativo.",
    );
    e.expired = data.error?.code === 190;
    throw e;
  }
  return data;
}
export function projectInstagramMedia(raw, story = false, now = Date.now()) {
  if (
    !numeric(raw.id) ||
    !["IMAGE", "VIDEO", "CAROUSEL_ALBUM"].includes(raw.media_type)
  )
    return null;
  const time = Date.parse(raw.timestamp),
    expires = time + 24 * 60 * 60 * 1000;
  if (!Number.isFinite(time) || time > now + 60000 || (story && expires <= now))
    return null;
  const image = httpsUrl(
    raw.media_type === "VIDEO" ? raw.thumbnail_url : raw.media_url,
    ["cdninstagram.com", "fbcdn.net"],
  );
  const video =
    raw.media_type === "VIDEO"
      ? httpsUrl(raw.media_url, ["cdninstagram.com", "fbcdn.net"])
      : "";
  const url = httpsUrl(raw.permalink, ["instagram.com"]);
  if (!image && !video && !url) return null;
  return {
    id: String(raw.id),
    type: raw.media_type,
    title: text(
      raw.caption?.split("\n")[0] ||
        (story ? "Story da loja" : "Publicação no Instagram"),
      120,
    ),
    description: text(raw.caption),
    image,
    video,
    url,
    timestamp: new Date(time).toISOString(),
    ...(story ? { expiresAt: new Date(expires).toISOString() } : {}),
  };
}

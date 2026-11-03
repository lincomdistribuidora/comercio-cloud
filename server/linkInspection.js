import { lookup } from "node:dns/promises";
import { request } from "node:https";
import { BlockList } from "node:net";
import { XMLParser, XMLValidator } from "fast-xml-parser";
import { publicUrl } from "../src/domain/storefront.js";

const blocked = new BlockList();
for (const [ip, prefix] of [
  ["0.0.0.0", 8],
  ["10.0.0.0", 8],
  ["100.64.0.0", 10],
  ["127.0.0.0", 8],
  ["169.254.0.0", 16],
  ["172.16.0.0", 12],
  ["192.0.0.0", 24],
  ["192.0.2.0", 24],
  ["192.168.0.0", 16],
  ["198.18.0.0", 15],
  ["198.51.100.0", 24],
  ["203.0.113.0", 24],
  ["224.0.0.0", 3],
])
  blocked.addSubnet(ip, prefix, "ipv4");
export const publicAddress = (ip) =>
  /^\d+\.\d+\.\d+\.\d+$/.test(ip) && !blocked.check(ip, "ipv4");

/** DNS verificado e fixado no socket; cada redirecionamento é validado novamente. */
export async function fetchPublic(
  url,
  signal = AbortSignal.timeout(8000),
  redirects = 0,
) {
  const u = new URL(publicUrl(url));
  const addresses = await Promise.race([
    lookup(u.hostname, { all: true, family: 4 }),
    new Promise((_, reject) => {
      if (signal.aborted) return reject(Error("Tempo de consulta excedido."));
      signal.addEventListener(
        "abort",
        () => reject(Error("Tempo de consulta excedido.")),
        { once: true },
      );
    }),
  ]);
  if (!addresses.length || addresses.some((a) => !publicAddress(a.address)))
    throw Error("Destino não permitido.");
  return new Promise((resolve, reject) => {
    const req = request(
      u,
      {
        signal,
        headers: {
          "User-Agent": "Orbita-LinkChecker/1.0",
          Accept:
            "text/html,application/rss+xml,application/atom+xml,application/xml;q=0.9",
        },
        lookup: (_, options, cb) =>
          options.all
            ? cb(null, [addresses[0]])
            : cb(null, addresses[0].address, 4),
      },
      (res) => {
        if ([301, 302, 303, 307, 308].includes(res.statusCode)) {
          res.resume();
          if (!res.headers.location || redirects >= 3)
            return reject(Error("Redirecionamentos excedidos."));
          fetchPublic(
            new URL(res.headers.location, u).href,
            signal,
            redirects + 1,
          ).then(resolve, reject);
          return;
        }
        const type = res.headers["content-type"] || "";
        if (!/text\/|xml|json/i.test(type)) {
          res.resume();
          return reject(Error("O link não contém uma página ou feed legível."));
        }
        let size = 0;
        const chunks = [];
        res.on("data", (chunk) => {
          size += chunk.length;
          if (size > 1024 * 1024)
            res.destroy(Error("Página acima do limite de consulta (1 MB)."));
          else chunks.push(chunk);
        });
        res.on("error", reject);
        res.on("end", () =>
          resolve({
            url: u.href,
            status: res.statusCode,
            type,
            body: Buffer.concat(chunks).toString("utf8"),
          }),
        );
      },
    );
    req.on("error", reject);
    req.end();
  });
}
const clean = (value, max = 600) =>
  String(typeof value === "object" ? value?.["#text"] || "" : value || "")
    .replace(/<[^>]*>/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max);
const list = (value) =>
  value == null ? [] : Array.isArray(value) ? value : [value];
function safeLink(value, base) {
  if (!value) return "";
  try {
    return publicUrl(new URL(value, base).href);
  } catch {
    return "";
  }
}
function attrs(tag) {
  return Object.fromEntries(
    [...tag.matchAll(/([\w:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)].map((m) => [
      m[1].toLowerCase(),
      m[2] ?? m[3],
    ]),
  );
}
export function parsePage(body, base) {
  const metas = [...body.matchAll(/<meta\b[^>]*>/gi)].map((m) => attrs(m[0]));
  return {
    title: clean(
      metas.find((m) => m.property === "og:title")?.content ||
        /<title\b[^>]*>([\s\S]*?)<\/title>/i.exec(body)?.[1],
      200,
    ),
    description: clean(
      metas.find(
        (m) => m.name === "description" || m.property === "og:description",
      )?.content,
    ),
    feeds: [
      ...new Set(
        [...body.matchAll(/<link\b[^>]*>/gi)]
          .map((m) => attrs(m[0]))
          .filter(
            (a) =>
              a.rel?.split(/\s+/).includes("alternate") &&
              /(?:rss|atom)\+xml/i.test(a.type),
          )
          .map((a) => safeLink(a.href, base))
          .filter(Boolean),
      ),
    ].slice(0, 3),
  };
}
export function parseFeed(body, base) {
  if (/<!DOCTYPE|<!ENTITY/i.test(body) || XMLValidator.validate(body) !== true)
    return null;
  const xml = new XMLParser({
    ignoreAttributes: false,
    processEntities: false,
    parseTagValue: false,
  }).parse(body);
  const root = xml.rss?.channel || xml.feed || xml["rdf:RDF"];
  if (!root) return null;
  const entries = list(root.item || root.entry || xml["rdf:RDF"]?.item);
  return {
    title: clean(root.title, 200),
    count: entries.length,
    items: entries
      .slice(0, 20)
      .map((e) => ({
        title: clean(e.title, 200),
        description: clean(
          e.description || e.summary || e.content || e["content:encoded"],
        ),
        url: safeLink(
          typeof e.link === "string"
            ? e.link
            : list(e.link).find(
                (l) => !l["@_rel"] || l["@_rel"] === "alternate",
              )?.["@_href"],
          base,
        ),
      })),
  };
}
export async function inspectLink(value, fetcher = fetchPublic) {
  const url = publicUrl(value);
  if (!url) throw Error("Preencha a URL pública HTTPS.");
  const signal = AbortSignal.timeout(15000),
    checkedAt = new Date().toISOString();
  const page = await fetcher(url, signal);
  if (page.status < 200 || page.status >= 300)
    return {
      checkedAt,
      url: page.url,
      status: page.status,
      state:
        page.status === 404 || page.status === 410 ? "missing" : "restricted",
      message:
        page.status === 404 || page.status === 410
          ? "O servidor informou que a página não foi encontrada."
          : "O servidor limitou a consulta. Isso não confirma que a página deixou de existir.",
      feeds: [],
    };
  const direct = parseFeed(page.body, page.url),
    metadata = direct
      ? { title: direct.title, description: "", feeds: [] }
      : parsePage(page.body, page.url);
  const feeds = direct ? [{ ...direct, url: page.url }] : [];
  const warnings = [];
  for (const feedUrl of metadata.feeds) {
    try {
      const response = await fetcher(feedUrl, signal);
      const feed =
        response.status === 200 && parseFeed(response.body, response.url);
      if (feed) feeds.push({ ...feed, url: response.url });
      else warnings.push("Um feed anunciado não pôde ser lido.");
    } catch {
      warnings.push("Um feed anunciado não pôde ser consultado.");
    }
  }
  const social =
    /(^|\.)(instagram\.com|facebook\.com|fb\.com|whatsapp\.com|wa\.me)$/.test(
      new URL(page.url).hostname,
    );
  return {
    checkedAt,
    url: page.url,
    status: page.status,
    state: "reachable",
    title: metadata.title,
    description: metadata.description,
    feeds,
    warnings,
    message: feeds.length
      ? "Feed público encontrado. A contagem corresponde aos itens retornados pelo feed, não ao histórico completo."
      : social
        ? "Servidor acessível; a existência do perfil e suas publicações não foram confirmadas. Esta rede exige integração autorizada para consultar publicações."
        : "Página respondeu à consulta, mas não anunciou feed RSS/Atom legível. Isso não significa que não existam publicações.",
  };
}

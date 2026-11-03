import test from "node:test";
import assert from "node:assert/strict";
import {
  publicAddress,
  parsePage,
  parseFeed,
  inspectLink,
} from "../server/linkInspection.js";
test("consulta bloqueia endereços locais, privados e reservados", () => {
  for (const ip of [
    "127.0.0.1",
    "10.0.0.2",
    "169.254.169.254",
    "172.16.0.2",
    "192.168.0.1",
    "100.64.0.2",
    "0.0.0.0",
    "198.18.0.1",
    "224.0.0.1",
    "::1",
    "::ffff:127.0.0.1",
  ])
    assert.equal(publicAddress(ip), false, ip);
  assert.equal(publicAddress("8.8.8.8"), true);
});
test("descobre RSS/Atom e metadados em qualquer ordem dos atributos", () => {
  const page = parsePage(
    `<title>Loja</title><meta content='Descrição' name='description'><link href='/feed' type='application/rss+xml' rel='alternate'><link href='http://localhost/feed' type='application/atom+xml' rel='alternate'>`,
    "https://example.com",
  );
  assert.equal(page.title, "Loja");
  assert.equal(page.description, "Descrição");
  assert.deepEqual(page.feeds, ["https://example.com/feed"]);
});
test("lê RSS e Atom sem executar HTML nem entidades externas", () => {
  const rss = parseFeed(
    "<rss><channel><title>Notícias</title><item><title>Novidade</title><description><![CDATA[<b>Oi</b>]]></description><link>https://example.com/post</link></item></channel></rss>",
    "https://example.com",
  );
  assert.equal(rss.count, 1);
  assert.equal(rss.items[0].description, "Oi");
  const atom = parseFeed(
    '<feed><entry><title>Oferta</title><summary>Hoje</summary><link href="/oferta"/></entry></feed>',
    "https://example.com",
  );
  assert.equal(atom.items[0].url, "https://example.com/oferta");
  assert.equal(
    parseFeed(
      '<!DOCTYPE x [<!ENTITY xx SYSTEM "file:///etc/passwd">]><rss/>',
      "https://example.com",
    ),
    null,
  );
  assert.equal(
    parseFeed("<html><title>Sem feed</title></html>", "https://example.com"),
    null,
  );
});
test("não confunde consulta limitada com zero publicações; conta só itens retornados", async () => {
  const denied = await inspectLink("https://example.com", async () => ({
    url: "https://example.com",
    status: 403,
    body: "",
    type: "text/html",
  }));
  assert.equal(denied.state, "restricted");
  const social = await inspectLink("https://instagram.com/loja", async () => ({
    url: "https://instagram.com/loja",
    status: 200,
    body: "<title>Login</title>",
  }));
  assert.equal(social.feeds.length, 0);
  assert.match(social.message, /não foram confirmadas/);
  const feed = await inspectLink("https://example.com", async (url) => ({
    url,
    status: 200,
    body: url.endsWith("/feed")
      ? "<rss><channel><item><title>A</title></item><item><title>B</title></item></channel></rss>"
      : '<link rel="alternate" type="application/rss+xml" href="/feed">',
  }));
  assert.equal(feed.feeds[0].count, 2);
});

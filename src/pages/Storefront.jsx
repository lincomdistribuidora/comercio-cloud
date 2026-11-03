import { useEffect, useState } from "react";
import { repository } from "../application/repository";
import { sharedLocal } from "../infrastructure/localServerRepository";
import { localFileStore } from "../infrastructure/localFileStore";
import { companyAppearance } from "../domain/companyAppearance.js";
import { storefrontLinks } from "../domain/storefront.js";
function PublicLogo({ store }) {
  const [url, setUrl] = useState("");
  useEffect(() => {
    let active = true,
      temp = "";
    setUrl("");
    if (store.logoId) {
      if (sharedLocal)
        setUrl(
          `/__orbita-media/${encodeURIComponent(store.tenantId)}/${encodeURIComponent(store.logoId)}`,
        );
      else
        localFileStore
          .download(store.tenantId, store.logoId)
          .then((blob) => {
            if (active && blob) {
              temp = URL.createObjectURL(blob);
              setUrl(temp);
            }
          })
          .catch(() => {});
    }
    return () => {
      active = false;
      if (temp) URL.revokeObjectURL(temp);
    };
  }, [store.tenantId, store.logoId]);
  return url ? (
    <img
      src={url}
      alt={`Logo de ${store.name}`}
      onError={() => setUrl("")}
      className="h-24 max-w-[220px] object-contain"
    />
  ) : (
    <span className="text-2xl font-bold">{store.name}</span>
  );
}
function News({ posts }) {
  const [index, setIndex] = useState(0),
    [playing, setPlaying] = useState(
      () =>
        !globalThis.matchMedia?.("(prefers-reduced-motion: reduce)").matches,
    ),
    [hover, setHover] = useState(false);
  useEffect(() => {
    setIndex(0);
  }, [posts]);
  useEffect(() => {
    if (!playing || hover || posts.length < 2) return;
    const timer = setInterval(
      () => setIndex((i) => (i + 1) % posts.length),
      6500,
    );
    return () => clearInterval(timer);
  }, [playing, hover, posts.length]);
  if (!posts.length) return null;
  const post = posts[index % posts.length];
  return (
    <section
      className="rounded-3xl border border-current/20 bg-surface p-6 sm:p-8"
      aria-label="Notícias da loja"
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      onFocusCapture={() => setHover(true)}
      onBlurCapture={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setHover(false);
      }}
    >
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-2xl font-semibold">Novidades da loja</h2>
        {posts.length > 1 && (
          <button
            className="rounded-xl border px-3 py-2 text-sm"
            type="button"
            onClick={() => setPlaying((v) => !v)}
          >
            {playing ? "Pausar carrossel" : "Reproduzir carrossel"}
          </button>
        )}
      </div>
      <article
        className="grid gap-6 sm:grid-cols-2"
        aria-live={playing ? "off" : "polite"}
      >
        {post.image && (
          <img
            key={post.image}
            src={post.image}
            alt=""
            referrerPolicy="no-referrer"
            loading="lazy"
            onError={(e) => {
              e.currentTarget.style.display = "none";
            }}
            className="max-h-80 w-full rounded-2xl object-contain"
          />
        )}
        <div className={post.image ? "" : "sm:col-span-2"}>
          <time className="text-sm" dateTime={post.date}>
            {post.date.split("-").reverse().join("/")}
          </time>
          <h3 className="mt-2 text-2xl font-semibold">{post.title}</h3>
          <p className="mt-4 whitespace-pre-wrap leading-relaxed">
            {post.summary}
          </p>
          <a
            className="mt-6 inline-block rounded-xl border px-4 py-3 font-semibold"
            href={post.url}
            target="_blank"
            rel="noopener noreferrer"
          >
            Ver publicação original ↗
          </a>
        </div>
      </article>
      {posts.length > 1 && (
        <div className="mt-6 flex items-center justify-between gap-3">
          <button
            type="button"
            className="rounded-lg border px-3 py-2"
            onClick={() =>
              setIndex((i) => (i - 1 + posts.length) % posts.length)
            }
          >
            Anterior
          </button>
          <span>
            {index + 1} de {posts.length}
          </span>
          <button
            type="button"
            className="rounded-lg border px-3 py-2"
            onClick={() => setIndex((i) => (i + 1) % posts.length)}
          >
            Próxima
          </button>
        </div>
      )}
    </section>
  );
}
export function Storefront({ path }) {
  const [store, setStore] = useState(undefined),
    [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    setStore(undefined);
    repository
      .publicStore(path)
      .then((s) => {
        if (active) setStore(s);
      })
      .catch(() => {
        if (active) {
          setStore(null);
          setError(
            "Não foi possível carregar o site. Tente novamente mais tarde.",
          );
        }
      });
    return () => {
      active = false;
    };
  }, [path]);
  useEffect(() => {
    const previous = document.title;
    if (store) document.title = store.name + " · Sua loja";
    return () => {
      document.title = previous;
    };
  }, [store?.name]);
  if (store === undefined)
    return (
      <main className="p-8" role="status">
        Carregando loja…
      </main>
    );
  if (!store)
    return (
      <main className="mx-auto max-w-xl p-8">
        <h1 className="text-2xl font-semibold">Site indisponível</h1>
        <p className="mt-4">
          {error ||
            "Esta loja ainda não publicou seu site ou não está disponível neste endereço."}
        </p>
      </main>
    );
  const { site, appearance } = store,
    links = storefrontLinks(site),
    style = companyAppearance(
      appearance.backgroundColor,
      appearance.accentColor,
      appearance.fontFamily,
    );
  return (
    <div
      className="min-h-screen bg-mist text-ink"
      data-company-theme={!!appearance.backgroundColor || undefined}
      style={style}
    >
      <header className="border-b border-current/20 bg-surface">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-6 py-6">
          <PublicLogo store={store} />
          <nav className="flex flex-wrap gap-4">
            <a href={store.paths.home + "#contato"}>Contato e localização</a>
            {site.posts.length > 0 && (
              <a href={store.paths.home + "#novidades"}>Novidades</a>
            )}
          </nav>
        </div>
      </header>
      <main className="mx-auto max-w-6xl space-y-10 px-6 py-10 sm:py-16">
        <section className="py-8">
          <p className="mb-3 text-sm font-semibold uppercase tracking-widest text-brand">
            {store.name}
          </p>
          <h1 className="max-w-3xl text-4xl font-bold leading-tight sm:text-5xl">
            {site.headline || `Bem-vindo à ${store.name}`}
          </h1>
          {site.description && (
            <p className="mt-6 max-w-3xl whitespace-pre-wrap text-lg leading-relaxed">
              {site.description}
            </p>
          )}
          <div className="mt-8 flex flex-wrap gap-3">
            {links.whatsapp && (
              <a
                className="rounded-xl bg-emerald-800 px-5 py-3 font-semibold text-white"
                href={links.whatsapp}
                target="_blank"
                rel="noopener noreferrer"
              >
                Falar no WhatsApp
              </a>
            )}
            {links.phone && (
              <a
                className="rounded-xl border px-5 py-3 font-semibold"
                href={links.phone}
              >
                Ligar para a loja
              </a>
            )}
          </div>
        </section>
        <div id="novidades">
          <News posts={site.posts} />
        </div>
        <section
          id="contato"
          className="rounded-3xl border border-current/20 bg-surface p-6 sm:p-8"
        >
          <h2 className="text-2xl font-semibold">Venha nos visitar</h2>
          {(site.address || site.mapsUrl) && (
            <>
              <p className="mt-4">{site.address}</p>
              <div className="mt-4 flex flex-wrap gap-3">
                <a
                  className="rounded-xl border px-4 py-3"
                  href={links.maps}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Abrir no Google Maps
                </a>
                {links.geo && (
                  <a className="rounded-xl border px-4 py-3" href={links.geo}>
                    Escolher aplicativo de mapas
                  </a>
                )}
              </div>
            </>
          )}
          {links.phone && (
            <p className="mt-5">
              <a className="underline" href={links.phone}>
                +{site.phone}
              </a>
            </p>
          )}
          {site.socials.length > 0 && (
            <div className="mt-6 flex flex-wrap gap-3">
              {site.socials.map((s, i) => (
                <a
                  className="rounded-xl border px-4 py-3"
                  key={i}
                  href={s.url}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {s.label} ↗
                </a>
              ))}
            </div>
          )}
        </section>
      </main>
      <footer className="mx-auto flex max-w-6xl flex-wrap justify-between gap-4 border-t border-current/20 px-6 py-6 text-sm">
        <p>{store.name} · Feito com Órbita</p>
        <a href={store.paths.login}>Acesso da equipe</a>
      </footer>
    </div>
  );
}

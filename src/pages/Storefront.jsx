import { PublicInstagram } from "../components/PublicInstagram";
import { PublicMenus } from "../components/PublicMenus";
import { MenuImage } from "../components/MenuImage";
import { useEffect, useState } from "react";
import { repository } from "../application/repository";
import { sharedLocal } from "../infrastructure/localServerRepository";
import { localFileStore } from "../infrastructure/localFileStore";
import { isFirebase } from "../infrastructure/firebase";
import { firebaseMediaStore } from "../infrastructure/firebaseMediaStore";
import { companyAppearance } from "../domain/companyAppearance.js";
import { storefrontLinks } from "../domain/storefront.js";
function PublicLogo({ store }) {
  const [url, setUrl] = useState("");
  useEffect(() => {
    let active = true,
      temp = "";
    setUrl("");
    if (store.logoId) {
      if (isFirebase) firebaseMediaStore.read(store.tenantId,store.logoId,"logo",true).then(blob => { if (active && blob) { temp = URL.createObjectURL(blob); setUrl(temp); } }).catch(() => {});
      else if (sharedLocal)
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
  }, [posts.map((p) => p.url).join("|")]);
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
          <p className="mt-4 whitespace-pre-wrap leading-relaxed line-clamp-4">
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
    const refresh = () =>
      repository
        .publicStore(path)
        .then((s) => {
          if (active) {
            setStore(s);
            setError("");
          }
        })
        .catch(() => {
          if (active)
            setError(
              "Não foi possível atualizar o site. Tente novamente mais tarde.",
            );
        });
    refresh();
    const timer = setInterval(refresh, 30000);
    window.addEventListener("focus", refresh);
    return () => {
      active = false;
      clearInterval(timer);
      window.removeEventListener("focus", refresh);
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
        {error || "Carregando loja…"}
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
  const menus = store.menus || [],
    heroImage =
      menus.find((m) => m.coverImageId)?.coverImageId ||
      menus.flatMap((m) => m.items).find((i) => i.imageId)?.imageId;
  return (
    <div
      className="min-h-screen w-full bg-mist text-ink"
      data-company-theme={!!appearance.backgroundColor || undefined}
      style={{ ...style, minWidth: 0 }}
    >
      <header className="border-b border-current/15 bg-surface">
        <div className="mx-auto flex w-full max-w-[1440px] flex-wrap items-center justify-between gap-6 px-5 py-5 lg:px-10">
          <div className="flex items-center gap-4">
            <PublicLogo store={store} />
          </div>
          <nav
            className="flex flex-wrap items-center gap-x-6 gap-y-3 text-sm font-medium"
            aria-label="Navegação da loja"
          >
            {menus.length > 0 && (
              <a href={store.paths.home + "#cardapios"}>Cardápios</a>
            )}
            {site.posts.length > 0 && (
              <a href={store.paths.home + "#novidades"}>Novidades</a>
            )}
            {(store.instagram?.posts?.length > 0 ||
              store.instagram?.stories?.length > 0) && (
              <a href={store.paths.home + "#instagram"}>Instagram</a>
            )}
            <a href={store.paths.home + "#contato"}>Contato e localização</a>
          </nav>
        </div>
      </header>
      <main className="mx-auto w-full max-w-[1440px] space-y-16 px-5 py-10 sm:space-y-20 sm:py-14 lg:px-10">
        <section className="grid items-center gap-10 py-3 lg:grid-cols-[1.2fr_1fr] lg:gap-16">
          <div className="max-w-3xl">
            <p className="mb-4 text-xs font-semibold uppercase tracking-[.2em] text-brand">
              Bem-vindo à {store.name}
            </p>
            <h1 className="text-4xl font-bold leading-tight sm:text-5xl lg:text-6xl">
              {site.headline || "Boas escolhas para os seus melhores momentos"}
            </h1>
            {site.description && (
              <p className="mt-6 max-w-2xl whitespace-pre-line text-base leading-8 sm:text-lg">
                {site.description}
              </p>
            )}
            <div className="mt-8 flex flex-wrap gap-3">
              {menus.length > 0 && (
                <a
                  className="rounded-xl bg-emerald-800 px-5 py-3 font-semibold text-white"
                  href={store.paths.home + "#cardapios"}
                >
                  Ver cardápios
                </a>
              )}
              {links.whatsapp && (
                <a
                  className="rounded-xl border px-5 py-3 font-semibold"
                  href={links.whatsapp}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Falar no WhatsApp
                </a>
              )}
            </div>
          </div>
          {heroImage ? (
            <div className="overflow-hidden rounded-3xl bg-surface">
              <MenuImage
                publicView
                tenantId={store.tenantId}
                id={heroImage}
                alt={`Uma amostra das opções de ${store.name}`}
                className="h-72 w-full object-cover sm:h-96"
              />
              <div className="p-5">
                <p className="text-sm font-medium">
                  Conheça as opções selecionadas para você.
                </p>
              </div>
            </div>
          ) : (
            <div className="rounded-3xl border border-current/15 bg-surface p-7 sm:p-10">
              <p className="text-xs font-semibold uppercase tracking-widest text-brand">
                Estamos por perto
              </p>
              <h2 className="mt-4 text-2xl font-semibold">Vamos conversar?</h2>
              <p className="mt-4 leading-relaxed">
                Fale com nossa equipe e conheça as opções da loja.
              </p>
              {site.address && (
                <p className="mt-6 text-sm leading-relaxed">{site.address}</p>
              )}
              <div className="mt-6 flex flex-wrap gap-3">
                {links.phone && (
                  <a
                    className="rounded-xl border px-4 py-3 font-medium"
                    href={links.phone}
                  >
                    Ligar para a loja
                  </a>
                )}
                {links.maps && (
                  <a
                    className="rounded-xl border px-4 py-3"
                    href={links.maps}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Como chegar
                  </a>
                )}
              </div>
            </div>
          )}
        </section>
        <PublicMenus store={store} />
        <PublicInstagram content={store.instagram} />
        {site.posts.length > 0 && (
          <section id="novidades" className="scroll-mt-8 space-y-5">
            <div>
              <p className="text-xs font-semibold uppercase tracking-widest text-brand">
                Acompanhe nossa loja
              </p>
              <h2 className="mt-2 text-3xl font-semibold">
                Notícias e novidades
              </h2>
            </div>
            <News posts={site.posts} />
          </section>
        )}
        <section
          id="contato"
          className="scroll-mt-8 border-t border-current/15 pt-10"
        >
          <div className="grid gap-10 lg:grid-cols-2">
            <div>
              <p className="text-xs font-semibold uppercase tracking-widest text-brand">
                Visite ou fale com a gente
              </p>
              <h2 className="mt-3 text-3xl font-semibold">
                Contato e localização
              </h2>
              {site.address && (
                <p className="mt-5 max-w-xl leading-relaxed">{site.address}</p>
              )}
              <div className="mt-5 flex flex-wrap gap-3">
                {links.maps && (
                  <a
                    className="rounded-xl border px-4 py-3 text-sm font-medium"
                    href={links.maps}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Abrir no Google Maps
                  </a>
                )}
                {links.geo && (
                  <a
                    className="rounded-xl border px-4 py-3 text-sm font-medium"
                    href={links.geo}
                  >
                    Escolher aplicativo de mapas
                  </a>
                )}
              </div>
            </div>
            <div className="space-y-5 rounded-3xl border border-current/15 bg-surface p-7">
              <h3 className="text-lg font-semibold">
                Atendimento e redes sociais
              </h3>
              {links.phone && (
                <p>
                  <a className="underline" href={links.phone}>
                    +{site.phone}
                  </a>
                </p>
              )}
              {links.whatsapp && (
                <a
                  className="inline-block rounded-xl bg-emerald-800 px-5 py-3 font-semibold text-white"
                  href={links.whatsapp}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Conversar pelo WhatsApp
                </a>
              )}
              {site.socials.length > 0 && (
                <div className="flex flex-wrap gap-3 border-t border-current/15 pt-5">
                  {site.socials.map((s, i) => (
                    <a
                      className="rounded-xl border px-4 py-2 text-sm"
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
            </div>
          </div>
        </section>
      </main>
      <footer className="mt-12 border-t border-current/15 bg-surface">
        <div className="mx-auto flex max-w-[1440px] flex-wrap justify-between gap-4 px-5 py-7 text-sm lg:px-10">
          <p>{store.name} · Feito com Órbita</p>
          <a href={store.paths.login}>Acesso da equipe</a>
        </div>
      </footer>
    </div>
  );
}

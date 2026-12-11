import { useRef } from "react";
import { useTranslation } from "react-i18next";
import { useClock } from "../application/useClock";

/** Só recebe a projeção pública de conteúdos aprovados para esta loja. */
export function PublicInstagram({ content }) {
  const { t, i18n } = useTranslation();
  const locale = i18n.language === "ja" ? "ja-JP" : i18n.language === "en" ? "en-US" : "pt-BR";
  const now = useClock();
  const rails = useRef({});
  const posts = (content?.posts || []).slice(0, 20),
    stories = (content?.stories || []).filter(
      (s) => Date.parse(s.expiresAt) > now,
    );
  if (!posts.length && !stories.length) return null;
  return (
    <section id="instagram" className="scroll-mt-8 space-y-8">
      <div>
        <p className="text-xs font-semibold uppercase tracking-widest text-brand">
          {t("publicInstagram.followStore")}
        </p>
        <h2 className="mt-2 text-3xl font-semibold">
          {t("publicInstagram.title")}{content.username ? " · @" + content.username : ""}
        </h2>
      </div>
      {[
        [t("publicInstagram.stories"), stories],
        [t("publicInstagram.posts"), posts],
      ].map(
        ([label, items]) =>
          items.length > 0 && (
            <div key={label} className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h3 className="text-xl font-semibold">{label} · {items.length}</h3>
                <div className="flex gap-2">
                  {[[t("publicInstagram.previous"), -1], [t("publicInstagram.next"), 1]].map(([text, direction]) => (
                    <button type="button" key={text} aria-label={`${text}: ${label}`}
                      className="rounded-xl border border-current/20 px-4 py-2"
                      onClick={() => { const rail = rails.current[label]; rail?.scrollBy({ left: direction * rail.clientWidth, behavior: "smooth" }); }}>
                      {text}
                    </button>
                  ))}
                </div>
              </div>
              <div ref={(node) => { rails.current[label] = node; }}
                className="flex snap-x snap-mandatory gap-5 overflow-x-auto pb-4">
                {items.map((item) => (
                  <article
                    key={item.id}
                    className="w-[85%] shrink-0 snap-start overflow-hidden rounded-2xl border border-current/20 bg-surface sm:w-[48%] lg:w-[32%]"
                  >
                    {item.video ? (
                      <video
                        src={item.video}
                        poster={item.image || undefined}
                        controls
                        playsInline
                        preload="none"
                        className="max-h-96 w-full"
                      />
                    ) : (
                      item.image && (
                        <img
                          src={item.image}
                          alt={item.title}
                          loading="lazy"
                          referrerPolicy="no-referrer"
                          className="h-72 w-full object-contain"
                        />
                      )
                    )}
                    <div className="space-y-3 p-5">
                      <p className="font-semibold">{item.title}</p>
                      <p className="whitespace-pre-wrap line-clamp-4">
                        {item.description}
                      </p>
                      <time className="block text-sm" dateTime={item.timestamp}>
                        {new Date(item.timestamp).toLocaleDateString(locale)}
                      </time>
                      {item.url && (
                        <a
                          href={item.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-block underline"
                        >
                          {t("publicInstagram.viewInstagram")} ↗
                        </a>
                      )}
                    </div>
                  </article>
                ))}
              </div>
            </div>
          ),
      )}
    </section>
  );
}

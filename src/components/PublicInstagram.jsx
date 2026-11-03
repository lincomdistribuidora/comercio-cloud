/** Só recebe a projeção pública de conteúdos aprovados para esta loja. */
export function PublicInstagram({ content }) {
  const posts = content?.posts || [],
    stories = (content?.stories || []).filter(
      (s) => Date.parse(s.expiresAt) > Date.now(),
    );
  if (!posts.length && !stories.length) return null;
  return (
    <section id="instagram" className="scroll-mt-8 space-y-8">
      <div>
        <p className="text-xs font-semibold uppercase tracking-widest text-brand">
          Acompanhe nossa loja
        </p>
        <h2 className="mt-2 text-3xl font-semibold">
          No Instagram{content.username ? " · @" + content.username : ""}
        </h2>
      </div>
      {[
        ["Stories", stories],
        ["Publicações", posts],
      ].map(
        ([label, items]) =>
          items.length > 0 && (
            <div key={label} className="space-y-4">
              <h3 className="text-xl font-semibold">{label}</h3>
              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {items.map((item) => (
                  <article
                    key={item.id}
                    className="overflow-hidden rounded-2xl border border-current/20 bg-surface"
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
                        {new Date(item.timestamp).toLocaleDateString("pt-BR")}
                      </time>
                      {item.url && (
                        <a
                          href={item.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-block underline"
                        >
                          Ver no Instagram ↗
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

"use client";
import { translator } from "./locale";
import { MarketTicker } from "../components/MarketTicker";
import { Status, Share } from "../components/Options";
import { usePageTurn } from "../components/usePageTurn";
import { useEffect, useState } from "react";
import {
  BookOpen,
  Moon,
  Sun,
  Plus,
  Check,
  ChevronLeft,
  ChevronRight,
  Globe,
  Bookmark,
  Settings2,
} from "lucide-react";
import {
  MagazineGrid,
  ReaderModal,
  TopicSearchBar,
} from "../components/Magazine";
import type { Article } from "./news";

import { topicLabel } from "./news-topics";
import { initial, editions } from "./editions";
export default function Home() {
  const [topic, chooseTopic] = useState(initial),
    [region, regionSet] = useState("US/en");
  const [localPlaces, setLocalPlaces] = useState<Record<string, string>>({});
  const [placeDraft, setPlaceDraft] = useState<string | null>(null);
  const [country, language] = region.split("/");
  const locale = language.includes("-") ? language : language + "-" + country;
  const t = translator(locale);
  const regionNames = new Intl.DisplayNames([locale], { type: "region" });
  const languageNames = new Intl.DisplayNames([locale], { type: "language" });
  function editionName(edition: string) {
    const [regionCode, languageCode] = edition.split("/");
    return (
      regionNames.of(regionCode) +
      " · " +
      languageNames.of(languageCode.slice(0, 2))
    );
  }
  useEffect(() => {
    document.documentElement.lang = locale;
    document.title = "FlipNews";
  }, [locale]);
  const [shuffleSeed, setShuffleSeed] = useState(0);
  const localPlace = localPlaces[country] ?? "";
  const [dark, theme] = useState(false),
    [saved, save] = useState<string[]>([]),
    [menu, toggle] = useState(false);
  const [data, set] = useState<Article[] | null>(null),
    [error, fail] = useState(""),
    [retry, reload] = useState(0);
  const [days, setDays] = useState(0);
  const [recent, sort] = useState(true),
    [page, go] = useState(0),
    [active, read] = useState<Article | null>(null);
  const [options, settings] = useState(false),
    [font, setFont] = useState("Arial"),
    [size, resize] = useState(100);
  const [readCounts, record] = useState<Record<string, number>>({}),
    [later, store] = useState<Article[]>([]),
    [list, listing] = useState(false),
    [sharing, share] = useState<Article | null>(null);

  function persist(key: string, value: unknown) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {}
  }
  function bookmark(a: Article) {
    const next = later.some((i) => i.link === a.link)
      ? later.filter((i) => i.link !== a.link)
      : [a, ...later];
    store(next);
    persist("later", next);
  }
  const [globalOpens, setGlobalOpens] = useState<Record<string, number>>({});
  function markRead(a: Article) {
    fetch("/api/article-opens", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ link: a.link }),
      keepalive: true,
    })
      .then(async (response) => {
        if (!response.ok) return;
        const { count } = await response.json();
        setGlobalOpens((current) => ({
          ...current,
          [a.link]: Math.max(current[a.link] ?? 0, count),
        }));
      })
      .catch(() => {});
    read(null);
    const next = { ...readCounts, [a.link]: (readCounts[a.link] ?? 0) + 1 };
    record(next);
    persist("readCounts", next);
  }

  useEffect(() => {
    function outside(e: Event) {
      if (!(e.target as Element).closest(".tools")) {
        settings(false);
        toggle(false);
      }
    }
    function key(e: KeyboardEvent) {
      if (e.key === "Escape") {
        settings(false);
        toggle(false);
      }
    }
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", key);
    };
  }, []);
  useEffect(() => {
    try {
      const previousReads: string[] = JSON.parse(localStorage.reads || "[]");
      record(
        JSON.parse(localStorage.readCounts || "null") ??
          Object.fromEntries(previousReads.map((link) => [link, 1])),
      );
      store(JSON.parse(localStorage.later || "[]"));
      setFont(localStorage.font || "Arial");
      resize(Number(localStorage.size) || 100);
      theme(localStorage.dark === "true");
      save(JSON.parse(localStorage.magazines || "[]"));
      setLocalPlaces(JSON.parse(localStorage.localPlaces || "{}") ?? {});
      if (Object.hasOwn(editions, localStorage.region))
        regionSet(localStorage.region);
    } catch {}
  }, []);
  useEffect(() => {
    const controller = new AbortController();
    const [gl, hl] = region.split("/");
    set(null);
    fail("");
    go(0);
    let busy = false;
    const url =
      "/api/news?" +
      new URLSearchParams({
        topic,
        gl,
        hl,
        days: String(days),
        ...(topic === "Local" && localPlace ? { place: localPlace } : {}),
      });
    async function refresh(first = false) {
      if (busy || controller.signal.aborted || (!first && document.hidden))
        return;
      busy = true;
      try {
        const res = await fetch(url, {
          signal: controller.signal,
          cache: "no-store",
        });
        const result = await res.json();
        if (controller.signal.aborted) return;
        if (!res.ok) throw Error(result.error);
        set((old) =>
          old?.length && (!result.articles.length || result.partial)
            ? old
            : result.articles,
        );
        fail("");
      } catch {
        if (!controller.signal.aborted && first) fail("refresh");
      } finally {
        busy = false;
      }
    }
    refresh(true);
    const resume = () => refresh();
    const timer = setInterval(resume, 60000);
    document.addEventListener("visibilitychange", resume);
    return () => {
      controller.abort();
      clearInterval(timer);
      document.removeEventListener("visibilitychange", resume);
    };
  }, [topic, region, retry, days, localPlace]);
  function saveLocalPlace(value: string) {
    const next = { ...localPlaces, [country]: value.trim() };
    setLocalPlaces(next);
    persist("localPlaces", next);
    setPlaceDraft(null);
    go(0);
  }
  function choose(s: string) {
    setPlaceDraft(null);
    listing(false);
    chooseTopic(s);
    toggle(false);
    go(0);
  }
  const liked = saved.includes(topic);
  const items = list ? later : data;
  useEffect(() => {
    if (recent || !items?.length) return;
    const controller = new AbortController();
    async function refresh() {
      if (document.hidden || controller.signal.aborted) return;
      const links = [...new Set(items!.map((article) => article.link))];
      try {
        const batches = await Promise.all(
          Array.from(
            { length: Math.ceil(links.length / 80) },
            async (_, index) => {
              const batch = links.slice(index * 80, (index + 1) * 80);
              const response = await fetch("/api/article-opens", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ links: batch }),
                signal: controller.signal,
              });
              if (!response.ok) throw Error("Conteo global no disponible");
              const { counts } = await response.json();
              return batch.map(
                (link, position) => [link, counts[position]] as const,
              );
            },
          ),
        );
        if (!controller.signal.aborted)
          setGlobalOpens((current) => {
            const next = { ...current };
            for (const [link, count] of batches.flat())
              next[link] = Math.max(current[link] ?? 0, count);
            return next;
          });
      } catch {}
    }
    refresh();
    const timer = setInterval(refresh, 60000);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      controller.abort();
      clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [recent, items]);

  const reads = Object.keys(readCounts);
  const discoveryOrder = new Map<string, number>();
  if (!recent && items) {
    const shuffled = items.map((article) => article.link);
    // Seeded Fisher–Yates keeps the order stable as counts refresh.
    let seed = shuffleSeed;
    for (let index = shuffled.length - 1; index > 0; index--) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      const pick = seed % (index + 1);
      [shuffled[index], shuffled[pick]] = [shuffled[pick], shuffled[index]];
    }
    if (
      shuffled.length > 1 &&
      shuffled.every((link, index) => link === items[index].link)
    ) {
      [shuffled[0], shuffled[1]] = [shuffled[1], shuffled[0]];
    }
    shuffled.forEach((link, index) => discoveryOrder.set(link, index));
  }
  const rows = items?.slice().sort((a, b) => {
    const popularity = (globalOpens[b.link] ?? 0) - (globalOpens[a.link] ?? 0);
    if (recent) return b.date - a.date;
    if (popularity) return popularity;
    if (globalOpens[a.link]) return b.date - a.date;
    return discoveryOrder.get(a.link)! - discoveryOrder.get(b.link)!;
  });
  const count = Math.ceil((rows?.length ?? 0) / 6);
  useEffect(() => {
    if ((list || data) && page >= count && page > 0) go(Math.max(0, count - 1));
  }, [count, page, data, list]);
  const { area, turn } = usePageTurn(
    page,
    count,
    go,
    !!active || !!sharing || menu || options,
  );
  const pager = (
    <div className="pager">
      {[-1, 1].map((dir) => (
        <button
          key={dir}
          className="circle"
          style={{ order: dir }}
          aria-label={dir < 0 ? t("Anterior") : t("Siguiente")}
          disabled={dir < 0 ? !page : page + 1 >= count}
          onClick={() => turn(dir)}
        >
          {dir < 0 ? <ChevronLeft /> : <ChevronRight />}
        </button>
      ))}
      <span aria-live="polite">
        {count ? page + 1 : 0} / {count}
      </span>
    </div>
  );
  return (
    <div
      className={dark ? "night" : "day"}
      style={
        {
          fontFamily: font + ", sans-serif",
          "--scale": size / 100,
        } as React.CSSProperties
      }
    >
      <Status
        reads={reads.length}
        locale={locale}
        edition={country + " · " + language.toUpperCase()}
        font={font}
        size={size}
      />
      <MarketTicker locale={locale} />
      <header>
        <div className="wrap">
          <div className="brand">
            <button className="logo" onClick={() => choose(initial)}>
              <svg width="34" height="34" viewBox="0 0 34 34" fill="#e12828">
                <path d="M1 1H33V10H1ZM1 13H23V22H1ZM1 25H10V34H1Z" />
              </svg>
              FlipNews
            </button>
            <div className="brand-links">
              <a
                className="profile-x"
                href="https://x.com/leofinanciero"
                target="_blank"
                rel="noopener noreferrer"
                aria-label={t(
                  "Conectar con @leofinanciero en X (abre otra pestaña)",
                )}
                title={t("Ver perfil en X")}
              >
                <svg
                  width="14"
                  height="14"
                  viewBox="0 0 24 24"
                  fill="currentColor"
                  aria-hidden="true"
                >
                  <path d="M18.9 2H22l-7.3 8.4L23 22h-6.6l-5.2-7.1L5 22H1.9l7.8-9L1.6 2h6.8l4.7 6.5L18.9 2Zm-1.4 18h1.9L7.4 3.9H5.5Z" />
                </svg>
                @leofinanciero
              </a>
              <a
                className="profile-x pulso-link"
                href="https://leofinanciero.github.io/inversiones/pulso/terminal.html"
                target="_blank"
                rel="noopener noreferrer"
              >
                Pulso
              </a>
            </div>
          </div>
          <TopicSearchBar topic={topic} language={language} choose={choose} />
          <div className="tools flex items-center gap-4">
            <button
              aria-expanded={menu}
              aria-label={t("Mis revistas")}
              onClick={() => {
                settings(false);
                toggle(!menu);
              }}
            >
              <BookOpen size={21} />
              <span>{t("Mis revistas")}</span>
            </button>
            <label className="relative" title={editionName(region)}>
              <Globe size={19} />
              <select
                aria-label={t("Edición")}
                value={region}
                onChange={(e) => {
                  setPlaceDraft(null);
                  regionSet(e.target.value);
                  localStorage.region = e.target.value;
                }}
              >
                {Object.keys(editions).map((value) => (
                  <option key={value} value={value}>
                    {editionName(value)}
                  </option>
                ))}
              </select>
            </label>
            <button
              aria-label={t("Cambiar tema visual")}
              onClick={() => {
                theme(!dark);
                localStorage.dark = String(!dark);
              }}
            >
              {dark ? <Sun size={21} /> : <Moon size={21} />}
            </button>
            <button
              aria-label={t("Leer después")}
              title={t("Leer después")}
              aria-pressed={list}
              onClick={() => {
                listing(!list);
                go(0);
                settings(false);
                toggle(false);
              }}
            >
              <Bookmark size={20} fill={list ? "currentColor" : "none"} />
              {later.length || ""}
            </button>
            <button
              aria-label={t("Opciones de lectura")}
              title={t("Opciones de lectura")}
              aria-expanded={options}
              onClick={() => {
                toggle(false);
                settings(!options);
              }}
            >
              <Settings2 size={19} />
              Aa
            </button>
            {options && (
              <aside className="options">
                <strong>{t("Opciones de lectura")}</strong>
                <label>
                  {t("Antigüedad de las noticias")}
                  <select
                    value={days}
                    onChange={(e) => {
                      setDays(Number(e.target.value));
                      listing(false);
                      settings(false);
                    }}
                  >
                    <option value={0}>{t("Todas las fechas")}</option>
                    <option value={1}>{t("Últimas 24 horas")}</option>
                    <option value={7}>{t("Últimos 7 días")}</option>
                    <option value={30}>{t("Últimos 30 días")}</option>
                  </select>
                </label>
                <label>
                  {t("Tipo de letra")}
                  <select
                    aria-label={t("Tipo de letra")}
                    value={font}
                    onChange={(e) => {
                      setFont(e.target.value);
                      localStorage.font = e.target.value;
                    }}
                  >
                    {[
                      "Arial",
                      "Georgia",
                      "Verdana",
                      "Helvetica",
                      "Times New Roman",
                    ].map((f) => (
                      <option key={f}>{f}</option>
                    ))}
                  </select>
                </label>
                <div className="flex items-center justify-between">
                  {[-10, 10].map((step) => (
                    <button
                      className="circle"
                      key={step}
                      style={{ order: step }}
                      aria-label={
                        step < 0 ? t("Disminuir letra") : t("Aumentar letra")
                      }
                      disabled={size + step < 80 || size + step > 150}
                      onClick={() => {
                        resize(size + step);
                        localStorage.size = String(size + step);
                      }}
                    >
                      {step < 0 ? "A−" : "A+"}
                    </button>
                  ))}
                  {size}%
                </div>
                <button
                  onClick={() => {
                    setFont("Arial");
                    resize(100);
                    localStorage.font = "Arial";
                    localStorage.size = "100";
                  }}
                >
                  {t("Restablecer letra")}
                </button>
              </aside>
            )}
            {menu && (
              <aside>
                <strong>{t("Mis revistas")}</strong>
                {saved.length ? (
                  saved.map((s) => (
                    <button key={s} onClick={() => choose(s)}>
                      {s === initial ? t(initial) : topicLabel(s, language)}
                    </button>
                  ))
                ) : (
                  <p>{t("Guarda un tema con el botón + junto al título.")}</p>
                )}
              </aside>
            )}
          </div>
        </div>
      </header>
      <main ref={area} className="wrap">
        <div className="heading">
          <div className="flex items-center gap-4">
            <h1>
              {list
                ? t("Leer después")
                : topic === initial
                  ? t(initial)
                  : topicLabel(topic, language)}
            </h1>
            {!list && (
              <button
                className="circle"
                aria-label={
                  liked ? t("Eliminar revista") : t("Guardar revista")
                }
                title={liked ? t("Eliminar revista") : t("Guardar revista")}
                aria-pressed={liked}
                onClick={() => {
                  const next = liked
                    ? saved.filter((s) => s !== topic)
                    : [topic, ...saved];
                  save(next);
                  localStorage.magazines = JSON.stringify(next);
                }}
              >
                {liked ? <Check /> : <Plus />}
              </button>
            )}
            {list && (
              <button onClick={() => choose(topic)}>{t("Volver")}</button>
            )}
            {!list && days > 0 && (
              <button
                className="period"
                onClick={() => setDays(0)}
                title={t("Quitar filtro de fecha")}
              >
                {days === 1 ? "24 h" : days + " " + t("días")} ×
              </button>
            )}
            {topic === "Local" && !list && (
              <button
                className="period local-place-trigger"
                type="button"
                aria-expanded={placeDraft !== null}
                aria-controls="local-place-form"
                aria-label={
                  localPlace
                    ? t("Cambiar ciudad o estado") + ": " + localPlace
                    : t("Elegir ciudad o estado")
                }
                onClick={() =>
                  setPlaceDraft(placeDraft === null ? localPlace : null)
                }
              >
                {localPlace || t("Elegir ubicación")}
              </button>
            )}
          </div>
          <div className="sort">
            {(["Destacados", "Más recientes"] as const).map((s, i) => (
              <button
                key={s}
                title={
                  i === 0
                    ? t("Más abiertas por todos los lectores de FlipNews")
                    : t("Más recientes")
                }
                aria-pressed={recent === !!i}
                onClick={() => {
                  if (!i && recent)
                    setShuffleSeed(Math.floor(Math.random() * 4294967296));
                  sort(!!i);
                  go(0);
                }}
              >
                {t(s)}
              </button>
            ))}
          </div>
          {pager}{" "}
          {placeDraft !== null && topic === "Local" && !list && (
            <form
              className="local-place"
              id="local-place-form"
              onSubmit={(event) => {
                event.preventDefault();
                saveLocalPlace(placeDraft ?? localPlace);
              }}
            >
              <label htmlFor="local-place">{t("Ciudad o estado")}</label>
              <input
                id="local-place"
                value={placeDraft ?? localPlace}
                onChange={(event) => setPlaceDraft(event.target.value)}
                maxLength={80}
                placeholder={t("Ej. Guadalajara, Jalisco")}
              />
              <button type="submit">{t("Guardar")}</button>
              {localPlace && (
                <button type="button" onClick={() => saveLocalPlace("")}>
                  {t("Ver todo el país")}
                </button>
              )}
            </form>
          )}
        </div>
        {error && !list ? (
          <div role="alert">
            {t("No se pudo actualizar Google News. Inténtalo de nuevo.")}
            <button
              className="underline mx-4"
              onClick={() => reload(retry + 1)}
            >
              {t("Reintentar")}
            </button>
          </div>
        ) : !rows ? (
          <section
            aria-label={t("Cargando noticias")}
            className="mag animate-pulse"
          >
            {Array.from({ length: 6 }, (_, i) => (
              <div className="placeholder" key={i} />
            ))}
          </section>
        ) : !rows.length ? (
          <p>
            {list
              ? t("Pulsa el marcador de una noticia para guardarla aquí.")
              : t("No hay noticias sobre este tema. Prueba otra búsqueda.")}
          </p>
        ) : (
          <>
            <div className="page-book">
              {[page - 1, page, page + 1]
                .filter((n) => n >= 0 && n < count)
                .map((n) => (
                  <div
                    key={JSON.stringify([topic, region, recent, n])}
                    hidden={n !== page}
                    inert={n !== page}
                    data-page={n + 1}
                  >
                    <MagazineGrid
                      articles={rows.slice(
                        Math.ceil((n * rows.length) / count),
                        Math.ceil(((n + 1) * rows.length) / count),
                      )}
                      page={n}
                      topic={topic}
                      lang={locale}
                      actions={{
                        open: markRead,
                        bookmark,
                        later,
                        reads,
                        share,
                        info: read,
                      }}
                    />
                  </div>
                ))}
            </div>
            <footer className="book-footer">
              <button
                className="book-corner"
                type="button"
                aria-label={t("Anterior")}
                title={t("Anterior")}
                disabled={!page}
                onClick={() => turn(-1)}
              >
                <ChevronLeft size={16} />
              </button>
              {pager}
              <button
                className="book-corner"
                type="button"
                aria-label={t("Siguiente")}
                title={t("Siguiente")}
                disabled={page + 1 >= count}
                onClick={() => turn(1)}
              >
                <ChevronRight size={16} />
              </button>
            </footer>
          </>
        )}
      </main>
      {sharing && (
        <Share locale={locale} a={sharing} close={() => share(null)} />
      )}
      {active && (
        <ReaderModal
          open={markRead}
          topic={topic}
          lang={locale}
          a={active}
          close={() => read(null)}
        />
      )}
    </div>
  );
}

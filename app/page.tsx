"use client";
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
        if (!controller.signal.aborted && first)
          fail("No se pudo actualizar Google News. Inténtalo de nuevo.");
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
  const rows = items?.slice().sort((a, b) => {
    const popularity = (globalOpens[b.link] ?? 0) - (globalOpens[a.link] ?? 0);
    return (!recent && popularity) || b.date - a.date;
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
          aria-label={dir < 0 ? "Anterior" : "Siguiente"}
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
      <Status reads={reads.length} />
      <header>
        <div className="wrap">
          <div className="brand">
            <button className="logo" onClick={() => choose(initial)}>
              <svg width="34" height="34" viewBox="0 0 34 34" fill="#e12828">
                <path d="M1 1H33V10H1ZM1 13H23V22H1ZM1 25H10V34H1Z" />
              </svg>
              FlipNews
            </button>
            <a
              className="profile-x"
              href="https://x.com/leofinanciero"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Conectar con @leofinanciero en X (abre otra pestaña)"
              title="Ver perfil en X"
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
          </div>
          <TopicSearchBar topic={topic} language={language} choose={choose} />
          <div className="tools flex items-center gap-4">
            <button
              aria-expanded={menu}
              aria-label="Mis revistas"
              onClick={() => {
                settings(false);
                toggle(!menu);
              }}
            >
              <BookOpen size={21} />
              <span>Mis revistas</span>
            </button>
            <label
              className="relative"
              title={editions[region as keyof typeof editions]}
            >
              <Globe size={19} />
              <select
                aria-label="Edición"
                value={region}
                onChange={(e) => {
                  setPlaceDraft(null);
                  regionSet(e.target.value);
                  localStorage.region = e.target.value;
                }}
              >
                {Object.entries(editions).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
            <button
              aria-label="Cambiar tema visual"
              onClick={() => {
                theme(!dark);
                localStorage.dark = String(!dark);
              }}
            >
              {dark ? <Sun size={21} /> : <Moon size={21} />}
            </button>
            <button
              aria-label="Leer después"
              title="Leer después"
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
              aria-label="Opciones de lectura"
              title="Opciones de lectura"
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
                <strong>Opciones de lectura</strong>
                <label>
                  Antigüedad de las noticias
                  <select
                    value={days}
                    onChange={(e) => {
                      setDays(Number(e.target.value));
                      listing(false);
                      settings(false);
                    }}
                  >
                    <option value={0}>Todas las fechas</option>
                    <option value={1}>Últimas 24 horas</option>
                    <option value={7}>Últimos 7 días</option>
                    <option value={30}>Últimos 30 días</option>
                  </select>
                </label>
                <label>
                  Tipo de letra
                  <select
                    aria-label="Tipo de letra"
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
                        step < 0 ? "Disminuir letra" : "Aumentar letra"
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
                  Restablecer letra
                </button>
              </aside>
            )}
            {menu && (
              <aside>
                <strong>Mis revistas</strong>
                {saved.length ? (
                  saved.map((s) => (
                    <button key={s} onClick={() => choose(s)}>
                      {s}
                    </button>
                  ))
                ) : (
                  <p>Guarda un tema con el botón + junto al título.</p>
                )}
              </aside>
            )}
          </div>
        </div>
      </header>
      <main ref={area} className="wrap">
        <div className="heading">
          <div className="flex items-center gap-4">
            <h1>{list ? "Leer después" : topicLabel(topic, language)}</h1>
            {!list && (
              <button
                className="circle"
                aria-label={liked ? "Eliminar revista" : "Guardar revista"}
                title={liked ? "Eliminar revista" : "Guardar revista"}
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
            {list && <button onClick={() => choose(topic)}>Volver</button>}
            {!list && days > 0 && (
              <button
                className="period"
                onClick={() => setDays(0)}
                title="Quitar filtro de fecha"
              >
                {days === 1 ? "24 h" : days + " días"} ×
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
                    ? "Cambiar ciudad o estado: " + localPlace
                    : "Elegir ciudad o estado"
                }
                onClick={() =>
                  setPlaceDraft(placeDraft === null ? localPlace : null)
                }
              >
                {localPlace || "Elegir ubicación"}
              </button>
            )}
          </div>
          <div className="sort">
            {["Destacados", "Más recientes"].map((s, i) => (
              <button
                key={s}
                title={
                  i === 0
                    ? "Más abiertas por todos los lectores de FlipNews"
                    : "Más recientes"
                }
                aria-pressed={recent === !!i}
                onClick={() => {
                  sort(!!i);
                  go(0);
                }}
              >
                {s}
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
              <label htmlFor="local-place">Ciudad o estado</label>
              <input
                id="local-place"
                value={placeDraft ?? localPlace}
                onChange={(event) => setPlaceDraft(event.target.value)}
                maxLength={80}
                placeholder="Ej. Guadalajara, Jalisco"
              />
              <button type="submit">Guardar</button>
              {localPlace && (
                <button type="button" onClick={() => saveLocalPlace("")}>
                  Ver todo el país
                </button>
              )}
            </form>
          )}
        </div>
        {error && !list ? (
          <div role="alert">
            {error}
            <button
              className="underline mx-4"
              onClick={() => reload(retry + 1)}
            >
              Reintentar
            </button>
          </div>
        ) : !rows ? (
          <section aria-label="Cargando noticias" className="mag animate-pulse">
            {Array.from({ length: 6 }, (_, i) => (
              <div className="placeholder" key={i} />
            ))}
          </section>
        ) : !rows.length ? (
          <p>
            {list
              ? "Pulsa el marcador de una noticia para guardarla aquí."
              : "No hay noticias sobre este tema. Prueba otra búsqueda."}
          </p>
        ) : (
          <>
            {[page - 1, page, page + 1]
              .filter((n) => n >= 0 && n < count)
              .map((n) => (
                <div
                  key={JSON.stringify([topic, region, recent, n])}
                  hidden={n !== page}
                  data-page={n + 1}
                >
                  <MagazineGrid
                    articles={rows.slice(
                      Math.ceil((n * rows.length) / count),
                      Math.ceil(((n + 1) * rows.length) / count),
                    )}
                    page={n}
                    topic={topic}
                    lang={region.slice(3, 5)}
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
            <footer>{pager}</footer>
          </>
        )}
      </main>
      {sharing && <Share a={sharing} close={() => share(null)} />}
      {active && (
        <ReaderModal
          open={markRead}
          topic={topic}
          lang={region.slice(3, 5)}
          a={active}
          close={() => read(null)}
        />
      )}
    </div>
  );
}

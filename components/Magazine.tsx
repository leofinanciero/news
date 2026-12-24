import { translator } from "../app/locale";
import {
  Bookmark,
  Share2,
  Info,
  Check,
  ArrowRight,
  Search,
  X,
  Microscope,
  Cpu,
  ChartNoAxesCombined,
  Trophy,
  Flag,
  Globe,
  MapPin,
  Clapperboard,
  HeartPulse,
  Shuffle,
} from "lucide-react";
import type { CSSProperties } from "react";
import { useEffect, useRef, useState } from "react";

import type { Article } from "../app/news";

import { googleNewsTopics, topicLabel } from "../app/news-topics";

const icons = {
  "U.S.": Flag,
  World: Globe,
  Local: MapPin,
  Business: ChartNoAxesCombined,
  Technology: Cpu,
  Entertainment: Clapperboard,
  Sports: Trophy,
  Science: Microscope,
  Health: HeartPulse,
};
export function TopicSearchBar({
  topic,
  language,
  choose,
}: {
  topic: string;
  language: string;
  choose: (s: string) => void;
}) {
  const t = translator(language);
  const [value, set] = useState("");
  return (
    <>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (value.trim()) {
            choose(value.trim());
            set("");
          }
        }}
      >
        <Search size={20} />
        <input
          type="search"
          aria-label={t("Buscar tema")}
          placeholder={t("Busca un tema para crear tu revista")}
          maxLength={120}
          value={value}
          onChange={(e) => set(e.target.value)}
        />
        <button aria-label={t("Buscar")}>
          <ArrowRight size={19} />
        </button>
      </form>
      <nav>
        <button
          className="random-topic"
          onClick={() => {
            const pool = Object.keys(googleNewsTopics).filter(
              (name) => name !== topic,
            );
            choose(pool[Math.floor(Math.random() * pool.length)]);
            set("");
          }}
        >
          <Shuffle size={16} />
          {t("Tema aleatorio")}
        </button>

        {(
          Object.keys(googleNewsTopics) as (keyof typeof googleNewsTopics)[]
        ).map((name) => {
          const Icon = icons[name];
          return (
            <button
              key={name}
              aria-pressed={name === topic}
              onClick={() => {
                choose(name);
                set("");
              }}
            >
              <Icon size={16} />
              {topicLabel(name, language)}
            </button>
          );
        })}
      </nav>
    </>
  );
}
function ago(date: number, locale: string) {
  if (!date) return "";
  const m = Math.max(0, Math.floor((Date.now() - date) / 60000));
  return new Intl.RelativeTimeFormat(locale, { numeric: "auto" }).format(
    -Math.floor(m < 60 ? m : m < 1440 ? m / 60 : m / 1440),
    m < 60 ? "minute" : m < 1440 ? "hour" : "day",
  );
}

type PhotoResult = {
  summary?: string;
  original?: string;
  image: string;
  credit?: string;
};
function usePhoto(a: Article, topic: string, lang: string, lead = false) {
  const [photo, set] = useState<PhotoResult | null>(null);
  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    async function load() {
      const id = new URL(a.link).pathname.split("/").pop();
      const queries = [
        ...(id ? ["id=" + encodeURIComponent(id)] : []),
        new URLSearchParams({ title: a.title, topic, lang }).toString(),
      ];
      let summary = a.summary;
      let original = a.original;
      const seen = new Set<string>();
      const candidates =
        lead && !summary
          ? [...queries.slice(0, 1), "", ...queries.slice(1)]
          : ["", ...queries];
      for (const query of candidates) {
        if (signal.aborted) return;
        try {
          const result: PhotoResult = query
            ? await (await fetch("/api/image?" + query, { signal })).json()
            : { image: a.image, credit: a.credit };
          if (result.summary && result.summary.trim() !== a.title.trim())
            summary ||= result.summary;
          if (result.original?.startsWith("https://"))
            original = result.original;
          if (!result.image || seen.has(result.image)) continue;
          seen.add(result.image);
          const img = new Image();
          img.referrerPolicy = "no-referrer";
          img.src = result.image;
          if (
            (await Promise.race([
              img.decode().then(() => true),
              new Promise((resolve) => setTimeout(() => resolve(false), 6500)),
            ])) &&
            img.naturalWidth >= 160 &&
            img.naturalHeight >= 90
          ) {
            if (!signal.aborted) set({ ...result, original, summary });
            return;
          }
        } catch {}
      }
      if (!signal.aborted) set({ image: "", original, summary });
    }
    load();
    return () => controller.abort();
  }, [a, topic, lang, lead]);
  return photo;
}
function Photo({ photo, lang }: { photo: PhotoResult; lang: string }) {
  const t = translator(lang);
  return (
    <img
      referrerPolicy="no-referrer"
      src={photo.image}
      alt={photo.credit ? t("Imagen ilustrativa de Wikimedia Commons") : ""}
    />
  );
}

type Actions = {
  open: (a: Article) => void;
  share: (a: Article) => void;
  info: (a: Article) => void;
  bookmark: (a: Article) => void;
  later: Article[];
  reads: string[];
};
type Grid = { topic: string; lang: string; actions: Actions };
export function ArticleCard({
  a,
  topic,
  lang,
  actions,
  lead,
  spans,
}: Grid & { a: Article; lead: boolean; spans: CSSProperties }) {
  const t = translator(lang);
  const photo = usePhoto(a, topic, lang, lead);
  const saved = actions.later.some((item) => item.link === a.link);
  const read = actions.reads.includes(a.link);
  return (
    <article
      style={spans}
      className={[
        lead ? "lead" : "",
        photo && !photo.image ? "text-only" : "",
      ].join(" ")}
    >
      <div className="photo">
        {photo ? (
          photo.image && <Photo photo={photo} lang={lang} />
        ) : (
          <div className="shimmer" />
        )}
      </div>
      <div className="actions">
        {read && (
          <span>
            <Check size={14} />
            <em>{t("Leída")}</em>
          </span>
        )}
        <button
          title={t("Resumen y fuente")}
          aria-label={t("Resumen y fuente")}
          onClick={() => actions.info(photo ? { ...a, ...photo } : a)}
        >
          <Info />
        </button>
        <button
          title={saved ? t("Quitar de Leer después") : t("Leer después")}
          aria-label={t("Leer después")}
          aria-pressed={saved}
          onClick={() => actions.bookmark(a)}
        >
          <Bookmark fill={saved ? "currentColor" : "none"} />
        </button>
        <button
          title={t("Compartir")}
          aria-label={t("Compartir")}
          onClick={() => actions.share(a)}
        >
          <Share2 />
        </button>
      </div>
      <div className="copy">
        <div className="meta">
          <b title={a.source}>{a.source}</b>
          {a.date > 0 && (
            <time title={new Date(a.date).toLocaleString(lang)}>
              {ago(a.date, lang)}
            </time>
          )}
        </div>
        <h2>
          <a
            title={a.title}
            href={photo?.original || a.link}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => actions.open(a)}
          >
            <span>{a.title}</span>
          </a>
        </h2>
        {lead && (photo?.summary || a.summary) && (
          <p className="lead-summary">{photo?.summary || a.summary}</p>
        )}
        {photo?.credit && <small>{t("Ilustrativa · Wikimedia")}</small>}
      </div>
    </article>
  );
}
const layouts: Record<number, number[][]> = {
  1: [[12]],
  2: [
    [7, 5],
    [5, 7],
  ],
  3: [
    [7, 5, 12],
    [12, 5, 7],
    [6, 3, 3],
  ],
  4: [
    [7, 5, 5, 7],
    [12, 4, 4, 4],
    [8, 4, 6, 6],
  ],
  5: [
    [7, 5, 4, 4, 4],
    [12, 6, 6, 5, 7],
    [7, 5, 3, 4, 5],
  ],
  6: [
    [7, 5, 3, 3, 3, 3],
    [12, 6, 6, 4, 4, 4],
    [6, 3, 3, 3, 4, 5],
  ],
};
const mobileLayouts: Record<number, number[][]> = {
  ...layouts,
  3: [
    [12, 6, 6],
    [7, 5, 12],
    [8, 4, 12],
  ],
  4: [
    [7, 5, 5, 7],
    [12, 6, 6, 12],
    [8, 4, 6, 6],
  ],
  5: [
    [12, 6, 6, 5, 7],
    [7, 5, 12, 6, 6],
    [8, 4, 5, 7, 12],
  ],
  6: [
    [7, 5, 6, 6, 5, 7],
    [8, 4, 5, 7, 6, 6],
    [6, 6, 7, 5, 4, 8],
  ],
};

export function MagazineGrid({
  articles,
  page,
  ...props
}: Grid & { articles: Article[]; page: number }) {
  const variants = layouts[articles.length];
  const desktop = variants[page % variants.length];
  const mobile = mobileLayouts[articles.length][page % variants.length];
  return (
    <section className="mag newspaper">
      {articles.map((a, index) => (
        <ArticleCard
          key={a.link}
          a={a}
          lead={index === 0}
          spans={
            {
              "--desktop-span": desktop[index],
              "--mobile-span": mobile[index],
            } as CSSProperties
          }
          {...props}
        />
      ))}
    </section>
  );
}
export function ReaderModal({
  open,
  a,
  close,
  topic,
  lang,
}: {
  a: Article;
  close: () => void;
  open: (a: Article) => void;
  topic: string;
  lang: string;
}) {
  const t = translator(lang);
  const photo = usePhoto(a, topic, lang);
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    ref.current?.showModal();
  }, []);
  return (
    <dialog
      ref={ref}
      onClose={close}
      aria-labelledby="headline"
      onClick={(e) => {
        if (e.target === ref.current) ref.current.close();
      }}
    >
      <div>
        <button
          className="circle ml-auto"
          aria-label={t("Cerrar")}
          onClick={() => ref.current?.close()}
        >
          <X />
        </button>
        <b>{a.source}</b>
        <small className="block my-3">
          {a.date
            ? new Date(a.date).toLocaleString(lang, {
                dateStyle: "long",
                timeStyle: "short",
              })
            : ""}
        </small>
        <h2 id="headline">{a.title}</h2>
        {photo?.image && <Photo photo={photo} lang={lang} />}
        {photo?.credit && (
          <a
            className="credit"
            href={photo.credit}
            target="_blank"
            rel="noreferrer"
          >
            {t("Imagen ilustrativa · Autor y licencia en Wikimedia Commons")}
          </a>
        )}
        <p>
          {photo?.summary ||
            a.summary ||
            t(
              "El medio solo compartió el titular en el RSS. Puedes leer la nota completa en su sitio.",
            )}
        </p>
        <a
          className="source"
          href={photo?.original || a.original || a.link}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => open(a)}
        >
          {t("Leer en la fuente")} <ArrowRight size={18} />
        </a>
      </div>
    </dialog>
  );
}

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
  Palette,
  Orbit,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";

import type { Article } from "../app/news";

const topics = [
  ["Exploración espacial", Orbit],
  ["Tecnología", Cpu],
  ["Economía", ChartNoAxesCombined],
  ["Ciencia", Microscope],
  ["Deportes", Trophy],
  ["Diseño", Palette],
] as const;
export function TopicSearchBar({
  topic,
  choose,
}: {
  topic: string;
  choose: (s: string) => void;
}) {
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
          aria-label="Buscar tema"
          placeholder="Busca un tema para crear tu revista"
          maxLength={120}
          value={value}
          onChange={(e) => set(e.target.value)}
        />
        <button aria-label="Buscar">
          <ArrowRight size={19} />
        </button>
      </form>
      <nav>
        {topics.map(([name, Icon]) => (
          <button
            key={name}
            aria-pressed={name === topic}
            onClick={() => {
              choose(name);
              set("");
            }}
          >
            <Icon size={16} />
            {name}
          </button>
        ))}
      </nav>
    </>
  );
}
function ago(date: number) {
  if (!date) return "";
  const m = Math.max(0, Math.floor((Date.now() - date) / 60000));
  return m < 1
    ? "ahora"
    : new Intl.RelativeTimeFormat("es").format(
        -Math.floor(m < 60 ? m : m < 1440 ? m / 60 : m / 1440),
        m < 60 ? "minute" : m < 1440 ? "hour" : "day",
      );
}

type PhotoResult = { original?: string; image: string; credit?: string };
function usePhoto(a: Article, topic: string, lang: string) {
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
      let original = a.original;
      const seen = new Set<string>();
      for (const query of ["", ...queries]) {
        if (signal.aborted) return;
        try {
          const result: PhotoResult = query
            ? await (await fetch("/api/image?" + query, { signal })).json()
            : { image: a.image, credit: a.credit };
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
            if (!signal.aborted) set({ ...result, original });
            return;
          }
        } catch {}
      }
      if (!signal.aborted) set({ image: "", original });
    }
    load();
    return () => controller.abort();
  }, [a, topic, lang]);
  return photo;
}
function Photo({ photo }: { photo: PhotoResult }) {
  return (
    <img
      referrerPolicy="no-referrer"
      src={photo.image}
      alt={photo.credit ? "Imagen ilustrativa de Wikimedia Commons" : ""}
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
}: Grid & { a: Article }) {
  const photo = usePhoto(a, topic, lang);
  const saved = actions.later.some((item) => item.link === a.link);
  const read = actions.reads.includes(a.link);
  return (
    <article className={photo && !photo.image ? "text-only" : ""}>
      <div className="photo">
        {photo ? (
          photo.image && <Photo photo={photo} />
        ) : (
          <div className="shimmer" />
        )}
      </div>
      <div className="actions">
        {read && (
          <span>
            <Check size={14} />
            <em>Leída</em>
          </span>
        )}
        <button
          title="Resumen y fuente"
          aria-label="Resumen y fuente"
          onClick={() => actions.info(photo ? { ...a, ...photo } : a)}
        >
          <Info />
        </button>
        <button
          title={saved ? "Quitar de Leer después" : "Leer después"}
          aria-label="Leer después"
          aria-pressed={saved}
          onClick={() => actions.bookmark(a)}
        >
          <Bookmark fill={saved ? "currentColor" : "none"} />
        </button>
        <button
          title="Compartir"
          aria-label="Compartir"
          onClick={() => actions.share(a)}
        >
          <Share2 />
        </button>
      </div>
      <div className="copy">
        <div className="meta">
          <b title={a.source}>{a.source}</b>
          {a.date > 0 && (
            <time title={new Date(a.date).toLocaleString("es-MX")}>
              {ago(a.date)}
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
        {photo?.credit && <small>Ilustrativa · Wikimedia</small>}
      </div>
    </article>
  );
}
export function MagazineGrid({
  articles,
  ...props
}: Grid & { articles: Article[] }) {
  return (
    <section className="mag">
      {articles.map((a) => (
        <ArticleCard key={a.link} a={a} {...props} />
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
          aria-label="Cerrar"
          onClick={() => ref.current?.close()}
        >
          <X />
        </button>
        <b>{a.source}</b>
        <small className="block my-3">
          {a.date
            ? new Date(a.date).toLocaleString("es-MX", {
                dateStyle: "long",
                timeStyle: "short",
              })
            : ""}
        </small>
        <h2 id="headline">{a.title}</h2>
        {photo?.image && <Photo photo={photo} />}
        {photo?.credit && (
          <a
            className="credit"
            href={photo.credit}
            target="_blank"
            rel="noreferrer"
          >
            Imagen ilustrativa · Autor y licencia en Wikimedia Commons
          </a>
        )}
        <p>
          {a.summary ||
            "El medio solo compartió el titular en el RSS. Puedes leer la nota completa en su sitio."}
        </p>
        <a
          className="source"
          href={photo?.original || a.original || a.link}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => open(a)}
        >
          Leer en la fuente <ArrowRight size={18} />
        </a>
      </div>
    </dialog>
  );
}

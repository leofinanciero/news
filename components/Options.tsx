import { useState, useEffect, useRef } from "react";
import {
  X,
  Copy,
  Send,
  Share2,
  Mail,
  Camera,
  MessageCircle,
} from "lucide-react";
import type { Article } from "../app/news";

export function Status({ reads }: { reads: number }) {
  const [now, tick] = useState<Date | null>(null),
    [visits, set] = useState<number | null>(null);
  const [local, setLocal] = useState(false);
  const started = useRef(false);
  useEffect(() => {
    tick(new Date());
    const timer = setInterval(() => tick(new Date()), 10000);
    if (!started.current) {
      started.current = true;
      fetch("/api/visits", {
        method: "POST",
        headers: { "X-FlipNews": "visit" },
      })
        .then((r) => r.json())
        .then((d) => {
          if (d.scope !== "browser") return set(d.visits);
          setLocal(true);
          const total =
            Number(localStorage.getItem("flipnews-visits") || 0) + 1;
          localStorage.setItem("flipnews-visits", String(total));
          set(total);
        })
        .catch(() => {});
    }
    return () => clearInterval(timer);
  }, []);
  return (
    <div className="status wrap">
      <time>
        {now?.toLocaleDateString("es-MX", {
          day: "numeric",
          month: "short",
          year: "numeric",
        })}{" "}
        ·{" "}
        {now?.toLocaleTimeString("es-MX", {
          hour: "2-digit",
          minute: "2-digit",
          hourCycle: "h23",
        })}
      </time>
      <span title="Noticias distintas abiertas en este navegador">
        {reads} leídas
      </span>
      <span
        title={
          local
            ? "Cargas de la página en este navegador"
            : "Cargas de la página en este servidor"
        }
      >
        {visits?.toLocaleString("es-MX") ?? "—"} visitas
      </span>
    </div>
  );
}

export function Share({ a, close }: { a: Article; close: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [note, set] = useState("");
  useEffect(() => {
    ref.current?.showModal();
  }, []);
  const url = encodeURIComponent(a.link),
    text = encodeURIComponent(a.title);
  async function copy(instagram = false) {
    try {
      await navigator.clipboard.writeText(a.link);
      set(
        instagram
          ? "Enlace copiado. Pégalo en un mensaje o en la etiqueta Enlace de tu historia de Instagram."
          : "Enlace copiado.",
      );
    } catch {
      set("Selecciona y copia el enlace de abajo.");
    }
  }
  return (
    <dialog
      className="share"
      ref={ref}
      aria-label="Compartir noticia"
      onClose={close}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <div>
        <button className="circle ml-auto" aria-label="Cerrar" onClick={close}>
          <X />
        </button>
        <h2>Compartir noticia</h2>
        <p>{a.title}</p>
        <div className="networks">
          <a
            href={"https://wa.me/?text=" + text + "%20" + url}
            target="_blank"
            rel="noreferrer"
          >
            <MessageCircle />
            WhatsApp
          </a>
          <a
            href={"https://www.facebook.com/sharer/sharer.php?u=" + url}
            target="_blank"
            rel="noreferrer"
          >
            <Share2 />
            Facebook
          </a>
          <button onClick={() => copy(true)}>
            <Camera />
            Instagram · copiar
          </button>
          <a
            href={"https://t.me/share/url?url=" + url + "&text=" + text}
            target="_blank"
            rel="noreferrer"
          >
            <Send />
            Telegram
          </a>
          <a href={"mailto:?subject=" + text + "&body=" + url}>
            <Mail />
            Correo
          </a>
          <button onClick={() => copy()}>
            <Copy />
            Copiar enlace
          </button>
          {typeof navigator.share === "function" && (
            <button
              onClick={() =>
                navigator.share({ title: a.title, url: a.link }).catch((e) => {
                  if (e.name !== "AbortError") set("Puedes copiar el enlace.");
                })
              }
            >
              <Share2 />
              Más aplicaciones
            </button>
          )}
        </div>
        <span role="status">{note}</span>
        {note && (
          <input
            readOnly
            aria-label="Enlace"
            value={a.link}
            onFocus={(e) => e.target.select()}
          />
        )}
      </div>
    </dialog>
  );
}

import { translator } from "../app/locale";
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

export function Status({
  reads,
  locale,
  edition,
  font,
  size,
}: {
  reads: number;
  locale: string;
  edition: string;
  font: string;
  size: number;
}) {
  const t = translator(locale);
  const [now, tick] = useState<Date | null>(null),
    [visits, setVisits] = useState<number | null>(null);
  const [globalVisits, setGlobalVisits] = useState(false);
  const started = useRef(false);
  useEffect(() => {
    tick(new Date());
    const timer = setInterval(() => tick(new Date()), 10000);
    function updateVisits(response: Response) {
      if (!response.ok) return;
      return response.json().then(({ visits, scope }) => {
        if (typeof visits !== "number") return;
        setVisits((previous) => Math.max(previous ?? 0, visits));
        setGlobalVisits(scope === "global");
      });
    }
    function refreshVisits() {
      if (!document.hidden)
        fetch("/api/visits")
          .then(updateVisits)
          .catch(() => {});
    }
    if (!started.current) {
      started.current = true;
      fetch("/api/visits", {
        method: "POST",
        headers: { "X-FlipNews": "visit" },
        keepalive: true,
      })
        .then(updateVisits)
        .catch(() => {});
    }
    const visitsTimer = setInterval(refreshVisits, 30000);
    document.addEventListener("visibilitychange", refreshVisits);
    return () => {
      clearInterval(timer);
      clearInterval(visitsTimer);
      document.removeEventListener("visibilitychange", refreshVisits);
    };
  }, []);
  return (
    <div className="status wrap">
      <time>
        {now?.toLocaleDateString(locale, {
          day: "numeric",
          month: "short",
          year: "numeric",
        })}{" "}
        ·{" "}
        {now?.toLocaleTimeString(locale, {
          hour: "2-digit",
          minute: "2-digit",
          hourCycle: "h23",
        })}
      </time>
      <span className="status-edition" title={t("Edición")}>
        {edition}
      </span>
      <span className="status-font" title={t("Tipo de letra")}>
        {font} · {size}%
      </span>
      <span title={t("Noticias distintas abiertas en este navegador")}>
        {reads} {t("leídas")}
      </span>
      <span
        title={
          globalVisits
            ? t("Visitas mundiales")
            : t("Cargas de la página en este servidor")
        }
      >
        {visits?.toLocaleString(locale) ?? "—"} {t("visitas")}
      </span>
    </div>
  );
}

export function Share({
  a,
  close,
  locale,
}: {
  a: Article;
  close: () => void;
  locale: string;
}) {
  const t = translator(locale);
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
          ? t(
              "Enlace copiado. Pégalo en un mensaje o en la etiqueta Enlace de tu historia de Instagram.",
            )
          : t("Enlace copiado."),
      );
    } catch {
      set(t("Selecciona y copia el enlace de abajo."));
    }
  }
  return (
    <dialog
      className="share"
      ref={ref}
      aria-label={t("Compartir noticia")}
      onClose={close}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <div>
        <button
          className="circle ml-auto"
          aria-label={t("Cerrar")}
          onClick={close}
        >
          <X />
        </button>
        <h2>{t("Compartir noticia")}</h2>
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
            {t("Instagram · copiar")}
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
            {t("Correo")}
          </a>
          <button onClick={() => copy()}>
            <Copy />
            {t("Copiar enlace")}
          </button>
          {typeof navigator.share === "function" && (
            <button
              onClick={() =>
                navigator.share({ title: a.title, url: a.link }).catch((e) => {
                  if (e.name !== "AbortError")
                    set(t("Puedes copiar el enlace."));
                })
              }
            >
              <Share2 />
              {t("Más aplicaciones")}
            </button>
          )}
        </div>
        <span role="status">{note}</span>
        {note && (
          <input
            readOnly
            aria-label={t("Enlace")}
            value={a.link}
            onFocus={(e) => e.target.select()}
          />
        )}
      </div>
    </dialog>
  );
}

import { createElement, useEffect, useState } from "react";
import { Pause, Play } from "lucide-react";
import { translator } from "../app/locale";

const indices = [
  "BMV:ME",
  "SP:SPX",
  "NASDAQ:NDX",
  "DJ:DJI",
  "TVC:RUT",
  "TVC:UKX",
  "XETR:DAX",
  "TVC:SX5E",
  "EURONEXT:PX1",
  "TVC:NI225",
  "HSI:HSI",
  "SSE:000001",
  "BMFBOVESPA:IBOV",
];
const blueChips = [
  "NASDAQ:NVDA",
  "NASDAQ:MSFT",
  "NASDAQ:AAPL",
  "NASDAQ:AMZN",
  "NYSE:JPM",
  "BMV:WALMEX",
  "BMV:AMX/B",
  "BMV:GFNORTE/O",
];
const categories = {
  all: "Todos los mercados",
  indices: "Índices",
  majors: "Acciones principales",
  volume: "Mayor volumen",
  gainers: "Mayores alzas",
  losers: "Mayores bajas",
} as const;
type Category = keyof typeof categories;
type Movers = Record<"volume" | "gainers" | "losers", string[]>;

const tickerScript =
  "https://widgets.tradingview-widget.com/w/en/tv-ticker-tape.js";

export function MarketTicker({
  locale,
  dark,
}: {
  locale: string;
  dark: boolean;
}) {
  const t = translator(locale);
  const [paused, setPaused] = useState(false);
  const [reduced, setReduced] = useState(false);
  const [failed, setFailed] = useState(false);
  const [category, setCategory] = useState<Category>("all");
  const [movers, setMovers] = useState<Movers | null>(null);
  const [moversUnavailable, setMoversUnavailable] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    async function refresh() {
      if (document.hidden) return;
      try {
        const response = await fetch("/api/market-movers", {
          signal: controller.signal,
        });
        if (!response.ok) throw Error("Market screener unavailable");
        const { movers, partial } = (await response.json()) as {
          movers: Movers;
          partial: boolean;
        };
        if (controller.signal.aborted) return;
        setMovers((current) => {
          if (!partial || !current) return movers;
          return {
            volume: movers.volume.length ? movers.volume : current.volume,
            gainers: movers.gainers.length ? movers.gainers : current.gainers,
            losers: movers.losers.length ? movers.losers : current.losers,
          };
        });
        setMoversUnavailable(partial);
      } catch {
        if (!controller.signal.aborted) setMoversUnavailable(true);
      }
    }
    refresh();
    const timer = setInterval(refresh, 300000);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      controller.abort();
      clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, []);

  const symbols =
    category === "all"
      ? [
          ...new Set([
            ...indices,
            ...blueChips,
            ...(movers
              ? [...movers.volume, ...movers.gainers, ...movers.losers]
              : []),
          ]),
        ]
      : category === "indices"
        ? indices
        : category === "majors"
          ? blueChips
          : (movers?.[category] ?? []);

  useEffect(() => {
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReduced(motion.matches);
    update();
    motion.addEventListener("change", update);
    return () => motion.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    // Load the provider's web component once, independently of its settings.
    let script = document.querySelector<HTMLScriptElement>(
      'script[src="' + tickerScript + '"]',
    );
    if (!script) {
      script = document.createElement("script");
      script.type = "module";
      script.src = tickerScript;
      document.head.append(script);
    }
    const onError = () => setFailed(true);
    script.addEventListener("error", onError);
    return () => script.removeEventListener("error", onError);
  }, []);

  return (
    <section
      className="market-ticker"
      aria-label={t("Cotizaciones bursátiles")}
    >
      {!reduced && (
        <button
          type="button"
          className="market-motion"
          onClick={() => setPaused(!paused)}
          aria-label={
            paused ? t("Reanudar cotizaciones") : t("Pausar cotizaciones")
          }
          title={paused ? t("Reanudar cotizaciones") : t("Pausar cotizaciones")}
        >
          {paused ? <Play size={15} /> : <Pause size={15} />}
        </button>
      )}
      <select
        className="market-category"
        value={category}
        aria-label={t("Categoría bursátil")}
        onChange={(event) => setCategory(event.target.value as Category)}
      >
        {(Object.keys(categories) as Category[]).map((key) => (
          <option key={key} value={key}>
            {t(categories[key])}
          </option>
        ))}
      </select>
      <div className="market-feed">
        {!symbols.length ? (
          <span>
            {movers
              ? t("Sin cotizaciones en esta categoría")
              : moversUnavailable
                ? t("Cotizaciones no disponibles")
                : t("Cargando cotizaciones")}
          </span>
        ) : failed ? (
          <span>{t("Cotizaciones no disponibles")}</span>
        ) : (
          createElement(
            "tv-ticker-tape",
            {
              symbols: symbols.join(","),
              "hide-logo": "",
              "hide-chart": "",
              "item-size": "compact",
              "color-theme": dark ? "dark" : "light",
              "disable-scroll": paused || reduced ? "" : undefined,
            },
            <span className="market-loading">
              {t("Cargando cotizaciones")}
            </span>,
          )
        )}
      </div>
    </section>
  );
}

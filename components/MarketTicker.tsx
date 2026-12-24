import { createElement, useEffect, useState } from "react";
import { Pause, Play } from "lucide-react";
import { translator } from "../app/locale";

const stocks = [
  "NASDAQ:NVDA",
  "NASDAQ:AAPL",
  "NASDAQ:MSFT",
  "NASDAQ:AMZN",
  "NASDAQ:GOOGL",
  "NASDAQ:META",
  "NASDAQ:AVGO",
  "NASDAQ:TSLA",
  "NYSE:BRK.B",
  "NYSE:JPM",
  "NYSE:WMT",
  "NYSE:LLY",
  "NYSE:V",
  "NYSE:MA",
  "NYSE:XOM",
  "NASDAQ:COST",
  "NASDAQ:NFLX",
  "NYSE:ORCL",
  "NYSE:UNH",
  "NYSE:JNJ",
  "NYSE:PG",
  "NYSE:HD",
  "NYSE:BAC",
  "NYSE:ABBV",
  "NYSE:CVX",
  "NYSE:KO",
  "NYSE:MRK",
  "NYSE:CRM",
  "NASDAQ:AMD",
  "NASDAQ:PLTR",
  "NYSE:GS",
  "NYSE:CAT",
  "NYSE:IBM",
  "NASDAQ:PEP",
  "NYSE:DIS",
  "NYSE:GE",
  "NASDAQ:ASML",
  "NYSE:TSM",
  "NYSE:SAP",
  "NYSE:TM",
  "NYSE:NVO",
  "NYSE:SHEL",
  "NYSE:HSBC",
  "NASDAQ:AZN",
  "NYSE:SONY",
  "NYSE:BABA",
  "NYSE:TTE",
  "BMV:WALMEX",
  "BMV:AMX",
  "BMV:GFNORTE/O",
] as const;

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
      <div className="market-feed">
        {failed ? (
          <span>{t("Cotizaciones no disponibles")}</span>
        ) : (
          createElement(
            "tv-ticker-tape",
            {
              symbols: stocks.join(","),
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

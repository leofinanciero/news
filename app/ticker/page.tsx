"use client";

import { useEffect, useState } from "react";
import { MarketTicker } from "../../components/MarketTicker";

export default function TickerPage() {
  const [dark, setDark] = useState(false);

  useEffect(() => {
    const preference = window.matchMedia("(prefers-color-scheme: dark)");
    const update = () => setDark(preference.matches);
    update();
    preference.addEventListener("change", update);
    return () => preference.removeEventListener("change", update);
  }, []);

  return (
    <div className={dark ? "night" : "day"} style={{ minHeight: 0 }}>
      <MarketTicker locale="es-MX" />
    </div>
  );
}

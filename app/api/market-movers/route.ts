import {
  blueChips,
  economicIndicators,
  indices,
  otherMarkets,
  type Quote,
} from "../../market-quotes";

const classifications = ["volume", "gainers", "losers"] as const;
type Classification = (typeof classifications)[number];
type Movers = Record<Classification, string[]>;

async function scan(market: "america" | "mexico", group: Classification) {
  const response = await fetch(
    "https://scanner.tradingview.com/" + market + "/scan",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: AbortSignal.timeout(5000),
      next: { revalidate: 300 },
      body: JSON.stringify({
        filter: [
          { left: "type", operation: "equal", right: "stock" },
          { left: "is_primary", operation: "equal", right: true },
          {
            left: "exchange",
            operation: "in_range",
            right: market === "america" ? ["NASDAQ", "NYSE"] : ["BMV", "BIVA"],
          },
          { left: "market_cap_basic", operation: "greater", right: 1000000000 },
          { left: "volume", operation: "greater", right: 0 },
          ...(group === "volume"
            ? []
            : [
                {
                  left: "change",
                  operation: group === "gainers" ? "greater" : "less",
                  right: 0,
                },
              ]),
        ],
        columns: ["name"],
        sort: {
          sortBy: group === "volume" ? "volume" : "change",
          sortOrder: group === "losers" ? "asc" : "desc",
        },
        range: [0, market === "america" ? 65 : 15],
      }),
    },
  );
  if (!response.ok) throw new Error("Market screener unavailable");
  const { data } = (await response.json()) as { data: { s: string }[] };
  return data
    .map(({ s }) => s)
    .filter((s) => /^(NYSE|NASDAQ|BMV|BIVA):[A-Z0-9./_-]+$/.test(s));
}

async function fetchQuotes(symbols: string[]) {
  const response = await fetch("https://scanner.tradingview.com/global/scan", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    signal: AbortSignal.timeout(5000),
    next: { revalidate: 60 },
    body: JSON.stringify({
      symbols: { tickers: symbols, query: { types: [] } },
      columns: ["name", "description", "close", "change", "currency"],
    }),
  });
  if (!response.ok) throw Error("Quotes unavailable");
  const { data } = (await response.json()) as {
    data: {
      s: string;
      d: [string, string, number | null, number | null, string | null];
    }[];
  };
  const quotes: Record<string, Quote> = {};
  for (const {
    s,
    d: [label, name, price, change, currency],
  } of data) {
    if (
      typeof price !== "number" ||
      !Number.isFinite(price) ||
      (price <= 0 && !s.startsWith("ECONOMICS:"))
    )
      continue;
    quotes[s] = {
      chartSymbol: s,
      label: s === "BMV:ME" ? "IPC" : label,
      name,
      price,
      change: Number.isFinite(change) ? change : null,
      currency,
    };
  }
  return quotes;
}

export async function GET() {
  const rankings = await Promise.all(
    classifications.map(async (group) => {
      const results = await Promise.allSettled([
        scan("america", group),
        scan("mexico", group),
      ]);
      return {
        group,
        symbols: results.flatMap((result) =>
          result.status === "fulfilled" ? result.value : [],
        ),
        partial: results.some((result) => result.status === "rejected"),
      };
    }),
  );
  const movers = Object.fromEntries(
    rankings.map(({ group, symbols }) => [group, symbols]),
  ) as Movers;
  const symbols = [
    ...new Set([
      ...indices,
      ...blueChips,
      ...economicIndicators,
      ...Object.values(movers).flat(),
      ...otherMarkets.flatMap((market) => market.symbols),
    ]),
  ];
  const quoteBatches = await Promise.allSettled(
    Array.from({ length: Math.ceil(symbols.length / 100) }, (_, index) =>
      fetchQuotes(symbols.slice(index * 100, (index + 1) * 100)),
    ),
  );
  const quotes: Record<string, Quote> = Object.assign(
    {},
    ...quoteBatches.flatMap((batch) =>
      batch.status === "fulfilled" ? [batch.value] : [],
    ),
  );
  for (const market of otherMarkets) {
    const available = market.symbols
      .map((symbol) => quotes[symbol])
      .find(Boolean);
    if (available)
      quotes[market.symbols[0]] = { ...available, label: market.label };
  }
  for (const group of classifications) {
    const available = movers[group].filter((symbol) => quotes[symbol]);
    const mexico = available.filter(
      (symbol) => symbol.startsWith("BMV:") || symbol.startsWith("BIVA:"),
    );
    const usa = available.filter((symbol) => !mexico.includes(symbol));
    movers[group] = [...usa.slice(0, 50 - mexico.length), ...mexico];
  }
  const partial =
    quoteBatches.some((batch) => batch.status === "rejected") ||
    rankings.some((result) => result.partial);
  return Response.json(
    { movers, quotes: Object.keys(quotes).length ? quotes : null, partial },
    {
      headers: {
        "Cache-Control": partial
          ? "no-store"
          : "public, s-maxage=60, stale-while-revalidate=60",
      },
    },
  );
}

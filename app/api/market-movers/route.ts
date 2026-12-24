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
        range: [0, 2],
      }),
    },
  );
  if (!response.ok) throw new Error("Market screener unavailable");
  const { data } = (await response.json()) as { data: { s: string }[] };
  return data
    .map(({ s }) => s)
    .filter((s) => /^(NYSE|NASDAQ|BMV|BIVA):[A-Z0-9./_-]+$/.test(s));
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
  const partial = rankings.some((result) => result.partial);
  return Response.json(
    { movers, partial },
    {
      headers: {
        "Cache-Control": partial
          ? "no-store"
          : "public, s-maxage=300, stale-while-revalidate=60",
      },
    },
  );
}

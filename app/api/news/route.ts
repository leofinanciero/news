import { initial } from "../../editions";
import { feedQueries } from "./sources";
import { parseFeed } from "./rss";
import type { Article } from "../../news";
const headers = {
  "Cache-Control": "no-store",
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};
export function OPTIONS() {
  return new Response(null, { status: 204, headers });
}
const cache = new Map<string, { expires: number; data: Promise<Article[]> }>();
async function download(query: string) {
  const res = await fetch("https://news.google.com/rss/search?" + query, {
    cache: "no-store",
    signal: AbortSignal.timeout(10000),
  });
  if (!res.ok) throw Error("RSS");
  return parseFeed(await res.text());
}
export async function GET(req: Request) {
  const params = new URL(req.url).searchParams;
  const q = params.get("topic")?.trim();
  const gl = params.get("gl") ?? "US",
    hl = params.get("hl") ?? "en";
  if (
    !q ||
    q.length > 120 ||
    !/^[A-Z]{2}$/.test(gl) ||
    !/^[a-z]{2}(-[A-Z0-9]{2,3})?$/.test(hl)
  )
    return Response.json(
      { error: "Revisa el tema, idioma y región." },
      { status: 400, headers },
    );

  const days = [1, 7, 30].includes(Number(params.get("days")))
    ? Number(params.get("days"))
    : 0;
  const feeds = feedQueries(q, hl, days);
  const results = await Promise.allSettled(
    feeds.map((term) => {
      const query = new URLSearchParams({
        q: term,
        hl: hl === "en" ? "en-" + gl : hl,
        gl,
        ceid: gl + ":" + hl,
      }).toString();
      let entry = cache.get(query);
      if (!entry || entry.expires <= Date.now()) {
        cache.delete(query);
        if (cache.size >= 100) cache.delete(cache.keys().next().value!);
        const data = download(query).catch((error) => {
          cache.delete(query);
          throw error;
        });
        entry = { expires: Date.now() + 30000, data };
        cache.set(query, entry);
      }
      return entry.data;
    }),
  );
  const success = results.filter((r) => r.status === "fulfilled");
  if (!success.length)
    return Response.json(
      { error: "No se pudo cargar Google News. Inténtalo de nuevo." },
      { status: 502, headers },
    );
  const seen = new Set<string>();
  const now = Date.now();
  const candidates = success.flatMap((r) => r.value);
  if (params.get("sort") !== "featured")
    candidates.sort((a, b) => b.date - a.date);
  const articles = candidates.filter((a) => {
    if (a.date > now || (days && a.date < now - days * 86400000)) return false;
    if (
      q === initial &&
      /^(Form (?:4 |FWP |[0-9]+-[KQ] )|Convert [0-9])|Size, Trends and Forecast to|Market Size (?:and|&) Forecast/i.test(
        a.title,
      )
    )
      return false;
    const key = a.title
      .normalize("NFD")
      .toLowerCase()
      .replace(/[^\p{L}\d]/gu, "");
    if (seen.has(key) || seen.has(a.link)) return false;
    seen.add(key);
    seen.add(a.link);
    return true;
  });

  return Response.json(
    { articles, partial: success.length < feeds.length },
    { headers },
  );
}

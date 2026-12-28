import { googleNewsTopics } from "../../news-topics";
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
  const res = await fetch(query, {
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
  const edition = {
    hl: hl === "en" ? "en-" + gl : hl,
    gl,
    ceid: gl + ":" + hl,
  };
  const topicId = Object.hasOwn(googleNewsTopics, q)
    ? googleNewsTopics[q as keyof typeof googleNewsTopics]
    : undefined;
  const root = "https://news.google.com/rss/";
  const localRegion = new Intl.DisplayNames([hl], { type: "region" }).of(gl);
  const localSearch = hl.startsWith("es") ? "noticias locales" : "local news";
  const localPlace = params
    .get("place")
    ?.slice(0, 80)
    .replace(/[^\p{L}\p{M}\p{N} .,'’–-]/gu, " ")
    .trim();
  const placeTerms = localPlace
    ?.split(",")
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => '"' + part + '"')
    .join(" ");
  const searchTopic =
    q === "Local" ? placeTerms || localRegion + " " + localSearch : q;
  const feeds = feedQueries(searchTopic, hl, days).map(
    (term) => root + "search?" + new URLSearchParams({ q: term, ...edition }),
  );
  const hasTopicFeed = Boolean(topicId && q !== "Local");
  if (hasTopicFeed)
    feeds.push(root + "topics/" + topicId + "?" + new URLSearchParams(edition));
  const coreFeedCount = feeds.length - Number(hasTopicFeed);
  const xSearch = feedQueries(searchTopic, hl, days)[0]
    .replace(/\bwhen:\d+[hdm]\b/gi, "")
    .trim();
  const xQuery =
    root +
    "search?" +
    new URLSearchParams({
      q: "site:x.com (" + xSearch + ") when:" + Math.min(days || 1, 7) + "d",
      ...edition,
    });
  feeds.push(xQuery);
  const results = await Promise.allSettled(
    feeds.map((query) => {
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
  if (!results.slice(0, -1).some((result) => result.status === "fulfilled"))
    return Response.json(
      { error: "No se pudo cargar Google News. Inténtalo de nuevo." },
      { status: 502, headers },
    );
  const seen = new Set<string>();
  const now = Date.now();
  const candidates = results.flatMap((result, index) => {
    if (result.status !== "fulfilled") return [];
    if (feeds[index] !== xQuery) return result.value;
    return result.value.filter((article) => article.source === "X");
  });
  let xPosts = 0;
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
    if (a.source === "X" && xPosts >= 8) return false;
    const key = a.title
      .normalize("NFD")
      .toLowerCase()
      .replace(/[^\p{L}\d]/gu, "");
    if (seen.has(key) || seen.has(a.link)) return false;
    seen.add(key);
    seen.add(a.link);
    if (a.source === "X") xPosts++;
    return true;
  });

  return Response.json(
    {
      articles,
      partial: results
        .slice(0, coreFeedCount)
        .some((result) => result.status === "rejected"),
    },
    { headers },
  );
}

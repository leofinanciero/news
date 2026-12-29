import { isFlightListing } from "../../flight-listings.ts";
import { XMLParser, XMLValidator } from "fast-xml-parser";
import * as he from "he";
import type { Article } from "../../news";

const parser = new XMLParser({
  ignoreAttributes: false,
  parseTagValue: false,
  processEntities: false,
});
const clean = (s = "") =>
  he
    .decode(he.decode(s).replace(/<[^>]*>/g, " "))
    .replace(/\s+/g, " ")
    .trim();
function secure(s = "") {
  try {
    const u = new URL(he.decode(s));
    return u.protocol === "https:" ? u.href : "";
  } catch {
    return "";
  }
}
const key = (s: string) =>
  s
    .normalize("NFD")
    .toLowerCase()
    .replace(/[^\p{L}\d]/gu, "");
export function parseFeed(xml: string) {
  if (/<!DOCTYPE/i.test(xml) || XMLValidator.validate(xml) !== true)
    throw Error("XML");
  const channel = parser.parse(xml).rss?.channel;
  if (!channel) throw Error("RSS");
  const articles: Article[] = [];
  const seen = new Set<string>();
  for (const item of [channel.item ?? []].flat()) {
    const publisher =
      clean(item.source?.["#text"] ?? item.source) || "Google News";
    const domain = secure(item.source?.["@_url"]);
    const isX =
      domain &&
      ["x.com", "www.x.com", "twitter.com", "www.twitter.com"].includes(
        new URL(domain).hostname,
      );
    const source = isX ? "X" : publisher;
    const headline = clean(item.title);
    const title = headline.endsWith(" - " + publisher)
      ? headline.slice(0, -publisher.length - 3)
      : headline;
    const link = secure(item.link);
    if (
      isFlightListing(domain) ||
      isFlightListing(link) ||
      /^flyteam(?:\.jp)?$/i.test(publisher)
    )
      continue;
    const id = key(title);
    if (!link || !id || seen.has(id) || seen.has(link)) continue;
    seen.add(id);
    seen.add(link);
    const desc = he.decode(item.description || "");
    const text = clean(desc);
    const summary = [id, id + key(source), key(headline)].includes(key(text))
      ? ""
      : text.slice(0, 600);
    const image = secure(
      item["media:content"]?.["@_url"] ||
        item["media:thumbnail"]?.["@_url"] ||
        (item.enclosure?.["@_type"]?.startsWith("image/") &&
          item.enclosure["@_url"]) ||
        desc.match(/<img[^>]+src=["']([^"']+)/i)?.[1],
    );
    articles.push({
      title,
      source,
      date: Date.parse(item.pubDate) || 0,
      link,
      summary,
      image,
    });
  }
  return articles;
}

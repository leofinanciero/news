import { isFlightListing } from "../../flight-listings.ts";
import { Parser } from "htmlparser2";
import { lookup } from "node:dns/promises";
import { get } from "node:https";
import ipaddr from "ipaddr.js";

function publisherMetadata(html: string, base: string) {
  const tags = new Map<string, string>();
  new Parser({
    onopentag(name, attrs) {
      if (name !== "meta" || !attrs.content) return;
      const key = (attrs.property || attrs.name || "").toLowerCase();
      if (!tags.has(key)) tags.set(key, attrs.content);
    },
  }).end(html);
  const summary = (tags.get("og:description") || tags.get("description") || "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 420);
  for (const tag of [
    "og:image:secure_url",
    "og:image",
    "og:image:url",
    "twitter:image",
    "twitter:image:src",
  ]) {
    const value = tags.get(tag)?.trim();
    if (!value) continue;
    try {
      const url = new URL(value, base);
      if (url.protocol === "http:") url.protocol = "https:";
      if (
        url.protocol === "https:" &&
        !url.username &&
        !url.password &&
        !url.port
      )
        return { image: url.href, summary };
    } catch {}
  }
  return { image: "", summary };
}

export function metadata(html: string, base: string) {
  return publisherMetadata(html, base).image;
}

// Google News serves an intermediate HTML page, not the publisher's metadata.
async function resolveStory(id: string, signal: AbortSignal) {
  const host = "https://news.google.com";
  let res = await fetch(host + "/rss/articles/" + id, {
    signal,
    redirect: "manual",
  });
  for (let i = 0; i < 3 && res.headers.get("location"); i++) {
    const target = new URL(res.headers.get("location")!, host);
    if (target.origin !== host) return target;
    res = await fetch(target, { signal, redirect: "manual" });
  }
  const html = await res.text();
  const sig = html.match(/data-n-a-sg="([^"]+)"/)?.[1];
  const ts = Number(html.match(/data-n-a-ts="(\d+)"/)?.[1]);
  if (!sig || !ts) throw Error("Missing article parameters");
  const context = [
    [
      "es-419",
      "MX",
      ["FINANCE_TOP_INDICES", "WEB_TEST_1_0_0"],
      null,
      null,
      1,
      1,
      "MX:es-419",
      null,
      180,
      null,
      null,
      null,
      null,
      null,
      0,
      null,
      null,
      [1608992183, 723341000],
    ],
    "es-419",
    "MX",
    1,
    [2, 3, 4, 8],
    1,
    0,
    "655000234",
    0,
    0,
    null,
    0,
  ];
  const request = ["garturlreq", context, id, ts, sig];
  const reply = await fetch(host + "/_/DotsSplashUi/data/batchexecute", {
    signal,
    method: "POST",
    body: new URLSearchParams({
      "f.req": JSON.stringify([
        [["Fbv4je", JSON.stringify(request), null, "generic"]],
      ]),
    }),
  });
  const line = (await reply.text()).split("\n").find((s) => s.startsWith("[["));
  if (!line) throw Error("Unknown response");
  const [type, url] = JSON.parse(JSON.parse(line)[0][2]);
  if (type !== "garturlres") throw Error("Missing article");
  return new URL(url);
}

// Pin a public IPv4 address for each hop. Never accept a client-supplied URL.
async function publisher(
  url: URL,
  signal: AbortSignal,
  depth = 0,
): Promise<{ image: string; summary?: string }> {
  if (
    depth > 3 ||
    url.protocol !== "https:" ||
    url.port ||
    url.username ||
    url.password ||
    url.hostname === "news.google.com" ||
    isFlightListing(url.href)
  )
    throw Error("Invalid destination");
  const { address } = await lookup(url.hostname, { family: 4 });
  if (ipaddr.parse(address).range() !== "unicast")
    throw Error("Private destination");
  signal.throwIfAborted();
  return new Promise((resolve, reject) => {
    const req = get(
      url,
      {
        signal,
        agent: false,
        family: 4,
        lookup: (_host, _opts, cb) => cb(null, address, 4),
        headers: {
          "User-Agent": "FlipNews/1.0 (news preview)",
          Accept: "text/html",
        },
      },
      (res) => {
        res.on("error", reject);
        if (
          res.headers.location &&
          res.statusCode! >= 300 &&
          res.statusCode! < 400
        ) {
          res.destroy();
          try {
            resolve(
              publisher(new URL(res.headers.location, url), signal, depth + 1),
            );
          } catch (e) {
            reject(e);
          }
          return;
        }
        if (
          res.statusCode !== 200 ||
          !res.headers["content-type"]?.includes("html")
        ) {
          resolve({ image: "" });
          res.destroy();
          return;
        }
        let html = "";
        res.setEncoding("utf8");
        res.on("data", (chunk) => {
          html += chunk;
          if (html.length > 512000 || /<\/head>/i.test(html)) {
            resolve(publisherMetadata(html, url.href));
            res.destroy();
          }
        });
        res.on("end", () => resolve(publisherMetadata(html, url.href)));
      },
    );
    req.on("error", reject);
  });
}
export async function original(id: string) {
  const signal = AbortSignal.timeout(7500);
  const url = await resolveStory(id, signal);
  if (
    url.protocol !== "https:" ||
    url.username ||
    url.password ||
    url.port ||
    url.hostname === "news.google.com" ||
    isFlightListing(url.href)
  )
    throw Error("Invalid story");
  return {
    original: url.href,
    ...(await publisher(url, signal).catch(() => ({ image: "" }))),
  };
}
export function searches(title: string, topic: string) {
  const words =
    title
      .match(/[\p{L}\d][\p{L}\d-]+/gu)
      ?.filter(
        (w) =>
          !/^(el|la|los|las|en|un|una|con|por|para|que|del|de|es|se|su|sus|al|como|más|qué|cómo|esta|este|estos|son|the|and|of|in|to|for|new|on|is)$/i.test(
            w,
          ),
      ) || [];
  const names = words.filter((w) => /^\p{Lu}/u.test(w));
  return [
    ...new Set(
      [
        [...new Set([...names, ...words])].slice(0, 3).join(" "),
        names.slice(0, 2).join(" "),
        topic,
      ].filter(Boolean),
    ),
  ];
}
type Page = {
  index: number;
  pageimage?: string;
  thumbnail?: { source: string };
};
export async function illustration(title: string, topic: string, lang: string) {
  const signal = AbortSignal.timeout(8500);
  for (const query of searches(title, topic)) {
    const params = new URLSearchParams({
      action: "query",
      format: "json",
      formatversion: "2",
      generator: "search",
      gsrsearch: query,
      gsrlimit: "10",
      prop: "pageimages",
      piprop: "thumbnail|name",
      pilicense: "free",
      pilimit: "10",
      pithumbsize: "1280",
    });
    const r = await fetch(
      "https://" + lang + ".wikipedia.org/w/api.php?" + params,
      {
        signal,
        headers: {
          "User-Agent":
            "FlipNews/1.0 (local RSS reader; https://localhost:3000)",
        },
      },
    );
    if (!r.ok) break;
    const pages: Page[] = (await r.json()).query?.pages || [];
    const matches = pages
      .sort((a, b) => a.index - b.index)
      .filter(
        (p) =>
          p.thumbnail?.source.startsWith(
            "https://upload.wikimedia.org/wikipedia/commons/",
          ) &&
          /\.(jpe?g|webp|png)$/i.test(p.pageimage || "") &&
          !/logo|flag of|icon|map of/i.test(p.pageimage!),
      );
    if (matches.length) {
      const pick =
        matches[
          query === topic
            ? Array.from(title).reduce((n, c) => n + c.charCodeAt(0), 0) %
              Math.min(4, matches.length)
            : 0
        ];
      return {
        image: pick.thumbnail!.source,
        credit:
          "https://commons.wikimedia.org/wiki/File:" +
          encodeURIComponent(pick.pageimage!),
      };
    }
  }
  return { image: "" };
}

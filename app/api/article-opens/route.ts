import { createHash } from "node:crypto";
import { redis } from "../../lib/redis";

const counterKey = "flipnews:article-opens:v1";
const headers = { "Cache-Control": "no-store" };

function articleKey(value: unknown) {
  if (typeof value !== "string" || value.length > 2048) return null;
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" || url.username || url.password) return null;
    if (
      url.hostname !== "news.google.com" ||
      !/^\/rss\/articles\/[\w-]+$/.test(url.pathname)
    )
      return null;
    return createHash("sha256").update(url.pathname).digest("hex");
  } catch {
    return null;
  }
}

export async function POST(request: Request) {
  const origin = request.headers.get("origin");
  if (origin && origin !== new URL(request.url).origin) {
    return new Response(null, { status: 403, headers });
  }

  const body = await request.json().catch(() => null);
  if (!body) return new Response(null, { status: 400, headers });

  try {
    if (Array.isArray(body.links) && body.links.length <= 80) {
      const keys = (body.links as unknown[]).map(articleKey);
      const valid = [
        ...new Set(keys.filter((key): key is string => key !== null)),
      ];
      const values: (string | null)[] = valid.length
        ? await redis(["HMGET", counterKey, ...valid])
        : [];
      const counts = new Map(
        valid.map((key, index) => [key, Number(values[index]) || 0]),
      );
      return Response.json(
        { counts: keys.map((key) => (key ? (counts.get(key) ?? 0) : 0)) },
        { headers },
      );
    }

    const key = articleKey(body.link);
    if (!key) return new Response(null, { status: 400, headers });
    const count = await redis(["HINCRBY", counterKey, key, "1"]);
    return Response.json({ count }, { headers });
  } catch {
    return Response.json(
      { error: "El conteo global no está disponible." },
      { status: 503, headers },
    );
  }
}

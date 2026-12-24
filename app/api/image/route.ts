import { original, illustration } from "./photos";
type Photo = { image: string; credit?: string };
const cache = new Map<string, { until: number; result: Promise<Photo> }>();
export async function GET(req: Request) {
  const p = new URL(req.url).searchParams;
  const id = p.get("id"),
    title = p.get("title")?.slice(0, 300),
    topic = p.get("topic")?.slice(0, 120),
    lang = ["en", "es", "pt", "de", "it", "ja", "fr"].includes(
      p.get("lang") || "",
    )
      ? p.get("lang")!
      : "en";
  if (id ? !/^[\w-]{12,2048}$/.test(id) : !title || !topic)
    return Response.json({ image: "" }, { status: 400 });
  const key = id || JSON.stringify([title, topic, lang]);
  let entry = cache.get(key);
  if (!entry || entry.until < Date.now()) {
    if (cache.size >= 1200) cache.delete(cache.keys().next().value!);
    const result = (
      id ? original(id) : illustration(title!, topic!, lang)
    ).catch(() => ({ image: "" }));
    entry = { until: Date.now() + 420000, result };
    cache.set(key, entry);
  }
  const photo = await entry.result;
  return Response.json(photo, {
    headers: {
      "Cache-Control": photo.image
        ? "private, max-age=420"
        : "private, max-age=60",
    },
  });
}

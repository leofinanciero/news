import { appendFile, stat } from "node:fs/promises";
import { join } from "node:path";
import { redis } from "../../lib/redis";

const counter = "flipnews:visits:v1";
const file = join(process.cwd(), ".flipnews-visits");
const headers = { "Cache-Control": "no-store" };

async function localCount() {
  try {
    return (await stat(file)).size;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return 0;
    throw error;
  }
}

export async function GET(req: Request) {
  try {
    if (!process.env.VERCEL)
      return Response.json(
        { visits: await localCount(), scope: "local" },
        { headers },
      );

    if (new URL(req.url).searchParams.get("history") === "1") {
      // HGETALL returns one consistent snapshot of the total and UTC day buckets.
      const fields = (await redis(["HGETALL", counter])) as string[];
      const entries: [string, number][] = [];
      for (let i = 0; i < fields.length; i += 2)
        entries.push([fields[i], Number(fields[i + 1])]);
      const values = Object.fromEntries(entries);
      const days = entries
        .filter(([date]) => /^\d{4}-\d{2}-\d{2}$/.test(date))
        .sort(([a], [b]) => a.localeCompare(b));
      return Response.json(
        {
          scope: "global",
          visits: values.total ?? 0,
          daily: Object.fromEntries(days),
        },
        { headers },
      );
    }

    const visits = Number(await redis(["HGET", counter, "total"]));
    return Response.json({ visits, scope: "global" }, { headers });
  } catch {
    return Response.json({ visits: null }, { status: 503, headers });
  }
}

export async function POST(req: Request) {
  const origin = req.headers.get("origin");
  if (
    req.headers.get("x-flipnews") !== "visit" ||
    (origin && origin !== new URL(req.url).origin)
  )
    return new Response(null, { status: 403, headers });
  try {
    if (process.env.VERCEL) {
      const day = new Date().toISOString().slice(0, 10);
      const visits = Number(
        await redis([
          "EVAL",
          "redis.call('HINCRBY', KEYS[1], ARGV[1], 1); return redis.call('HINCRBY', KEYS[1], 'total', 1)",
          "1",
          counter,
          day,
        ]),
      );
      return Response.json({ visits, scope: "global" }, { headers });
    }

    await appendFile(file, ".");
    return Response.json(
      { visits: await localCount(), scope: "local" },
      { headers },
    );
  } catch {
    return Response.json({ visits: null }, { status: 503, headers });
  }
}

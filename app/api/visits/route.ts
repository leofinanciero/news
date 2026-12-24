import { appendFile, stat } from "node:fs/promises";
import { join } from "node:path";
export async function POST(req: Request) {
  if (req.headers.get("x-flipnews") !== "visit")
    return new Response(null, { status: 400 });
  if (process.env.VERCEL) return Response.json({ scope: "browser" });
  try {
    // One byte per page load. Concurrent appends don't overwrite each other.
    const file = join(process.cwd(), ".flipnews-visits");
    await appendFile(file, ".");
    return Response.json({ visits: (await stat(file)).size });
  } catch {
    return Response.json({ visits: null }, { status: 503 });
  }
}

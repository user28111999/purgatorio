import { catalog } from "@/lib/catalog";
export async function GET(req: Request) {
  const q = new URL(req.url).searchParams.get("q")?.trim() || "";
  try {
    return Response.json(q.length >= 2 ? await catalog(q.slice(0, 200)) : []);
  } catch (e) {
    return Response.json({ error: (e as Error).message }, { status: 503 });
  }
}

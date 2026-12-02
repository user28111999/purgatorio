import { db } from "@/lib/db";
export async function GET(
  req: Request,
  ctx: { params: Promise<{ id: string }> },
) {
  const thumb = new URL(req.url).searchParams.has("thumb");
  const row = await db.imageAsset.findUnique({
    where: { id: (await ctx.params).id },
    select: { original: !thumb, thumbnail: thumb, mime: true },
  });
  if (!row) return new Response(null, { status: 404 });
  return new Response(Buffer.from(thumb ? row.thumbnail : row.original), {
    headers: {
      "Content-Type": thumb ? "image/webp" : row.mime,
      "Cache-Control": "public,max-age=31536000,immutable",
    },
  });
}

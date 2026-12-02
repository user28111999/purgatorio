import { db } from "@/lib/db";
import { cacheImage } from "@/lib/images";
import { sameOrigin } from "@/lib/http";
import { seedLibrary } from "@/scripts/seed-library";
import { POST as enrich } from "../games/enrich/route";
export async function POST(req: Request) {
  if (!sameOrigin(req)) return new Response(null, { status: 403 });
  const { id, action } = await req.json();
  if (!id) {
    if (action === "check")
      return Response.json({ empty: (await db.game.count()) === 0 });
    if (action === "seed" && (await db.game.count()) === 0) await seedLibrary();
    const games = await db.game.findMany({
      select: {
        id: true,
        title: true,
        metadataFetchedAt: true,
        coverUrl: true,
        heroUrl: true,
        logoUrl: true,
        gallery: true,
      },
    });
    return Response.json(
      games
        .filter(
          (g) =>
            !g.metadataFetchedAt ||
            [g.coverUrl, g.heroUrl, g.logoUrl, ...(g.gallery as string[])].some(
              (url) => url.startsWith("http"),
            ),
        )
        .map(({ id, title }) => ({ id, title })),
    );
  }
  const game = await db.game.findUniqueOrThrow({ where: { id } });
  const patch: Record<string, any> = {};
  if (!game.metadataFetchedAt) {
    const result = await enrich(
      new Request(req.url, {
        method: "POST",
        body: JSON.stringify({
          title: game.title,
          steamAppId: game.steamAppId || undefined,
          hltbId: game.hltbId,
          igdbId: game.igdbId,
        }),
      }),
    );
    const { data = {}, warnings = [] } = await result.json();
    for (const [key, value] of Object.entries(data)) {
      if (key === "title") continue;
      const current = game[key as keyof typeof game];
      if (
        current == null ||
        current === "" ||
        (Array.isArray(current) && !current.length)
      )
        patch[key] = value;
    }
    if (!result.ok) throw Error("Metadata lookup failed");
    patch.metadataFetchedAt = new Date();
  }
  let failed = 0;
  async function local(url: string) {
    try {
      return await cacheImage(url);
    } catch {
      failed++;
      return url;
    }
  }
  for (const key of ["coverUrl", "heroUrl", "logoUrl"] as const)
    patch[key] = await local(patch[key] ?? game[key]);
  patch.gallery = await Promise.all(
    ((patch.gallery ?? game.gallery) as string[]).map(local),
  );
  await db.game.updateMany({
    where: { id, updatedAt: game.updatedAt },
    data: patch,
  });
  return Response.json({ failed });
}

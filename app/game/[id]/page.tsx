import { catalog } from "@/lib/catalog";
import { db } from "@/lib/db";
import { notFound, redirect } from "next/navigation";
export default async function Page({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  if (!/^[1-9]\d*$/.test(id)) notFound();
  const [game] = await catalog("", id);
  if (!game) notFound();
  const existing = await db.game.findFirst({ where: { igdbId: id } });
  async function add() {
    "use server";
    const { summary, ...data } = game;
    await db.game.upsert({
      where: { importKey: "igdb:" + id },
      update: {},
      create: { ...data, importKey: "igdb:" + id },
    });
    redirect("/");
  }
  return (
    <main className="catalog-preview">
      <a href="/">Library</a>
      <h1>{game.title}</h1>
      {game.coverUrl && <img src={game.coverUrl} alt={game.title} />}
      <p>{game.summary}</p>
      {existing ? (
        <p>In your collection</p>
      ) : (
        <form action={add}>
          <button>Add to collection</button>
        </form>
      )}
      {game.gallery.map((url) => (
        <img key={url} src={url} alt="Game screenshot" />
      ))}
    </main>
  );
}

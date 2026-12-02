import { providerFetch } from "./provider-fetch";
import { cacheImage } from "./images";
let token = "",
  expires = 0;
export async function catalog(query: string, id?: string) {
  const client = process.env.TWITCH_CLIENT_ID,
    secret = process.env.TWITCH_CLIENT_SECRET;
  if (!client || !secret)
    throw Error("Configure Twitch credentials to search IGDB.");
  if (Date.now() >= expires) {
    const r = await providerFetch("https://id.twitch.tv/oauth2/token", {
      method: "POST",
      body: new URLSearchParams({
        client_id: client,
        client_secret: secret,
        grant_type: "client_credentials",
      }),
      signal: AbortSignal.timeout(8000),
    });
    if (!r.ok) throw Error("IGDB authentication failed");
    const t = await r.json();
    token = t.access_token;
    expires = Date.now() + 1000 * (t.expires_in - 60);
  }
  if (id && !/^[1-9]\d*$/.test(id)) throw Error("Invalid game ID");
  const r = await providerFetch("https://api.igdb.com/v4/games", {
    method: "POST",
    headers: { "Client-ID": client, Authorization: "Bearer " + token },
    body:
      (id ? "where id = " + id : "search " + JSON.stringify(query)) +
      "; fields name,summary,cover.image_id,screenshots.image_id; limit 8;",
    signal: AbortSignal.timeout(8000),
  });
  if (!r.ok) throw Error("IGDB is unavailable");
  const rows = (await r.json()) as {
    id: number;
    name: string;
    summary?: string;
    cover?: { image_id: string };
    screenshots?: { image_id: string }[];
  }[];
  return Promise.all(
    rows.map(async (g) => {
      async function image(key: string, size: string) {
        return cacheImage(
          "https://images.igdb.com/igdb/image/upload/t_" +
            size +
            "/" +
            key +
            ".jpg",
        ).catch(() => "");
      }
      return {
        title: g.name,
        igdbId: String(g.id),
        summary: g.summary,
        coverUrl:
          id && g.cover ? await image(g.cover.image_id, "cover_big") : "",
        gallery: id
          ? (
              await Promise.all(
                (g.screenshots || []).map((s) =>
                  image(s.image_id, "screenshot_big"),
                ),
              )
            ).filter(Boolean)
          : [],
      };
    }),
  );
}

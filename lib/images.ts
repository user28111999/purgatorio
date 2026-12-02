import { lookup } from "node:dns";
import ipaddr from "ipaddr.js";
import { Agent, fetch as publicFetch } from "undici";
const publicAddress = (address: string) =>
  ipaddr.process(address).range() === "unicast";
const dispatcher = new Agent({
  connect: {
    lookup(host, options, callback) {
      lookup(host, { ...options, all: true }, (error, addresses) => {
        if (
          error ||
          !addresses.length ||
          addresses.some((a) => !publicAddress(a.address))
        )
          return callback(error || Error("Private image host"), "", 0);
        if (options.all) callback(null, addresses);
        else callback(null, addresses[0].address, addresses[0].family);
      });
    },
  },
});
function publicImage(
  url: string,
  options: { redirect: "error"; signal: AbortSignal },
) {
  const host = new URL(url).hostname.replace(/^\[|\]$/g, "");
  if (ipaddr.isValid(host) && !publicAddress(host))
    throw Error("Private image host");
  return publicFetch(url, { ...options, dispatcher });
}
import sharp from "sharp";
import { createHash } from "node:crypto";
import { db } from "./db";
import { providerFetch } from "./provider-fetch";

export async function storeImage(bytes: Buffer) {
  if (bytes.length > 20 * 1024 * 1024) throw Error("Image exceeds 20 MB");
  const id = createHash("sha256").update(bytes).digest("hex");
  const image = sharp(bytes, { limitInputPixels: 40000000 });
  const format = (await image.metadata()).format;
  if (!["jpeg", "png", "webp", "gif", "avif"].includes(format || ""))
    throw Error("Unsupported image format");
  const thumb = await image
    .rotate()
    .resize(360, 360, { fit: "inside", withoutEnlargement: true })
    .webp()
    .toBuffer();
  await db.imageAsset.upsert({
    where: { id },
    update: {},
    create: {
      id,
      original: new Uint8Array(bytes),
      thumbnail: new Uint8Array(thumb),
      mime: "image/" + format,
    },
  });
  return "/api/images/" + id;
}

export async function cacheImage(url: string) {
  if (!url || /^\/api\/images\/[a-f0-9]{64}$/.test(url)) return url;
  const cached = await db.imageSource.findUnique({ where: { url } });
  if (cached) return "/api/images/" + cached.assetId;
  const host = new URL(url);
  if (
    !["http:", "https:"].includes(host.protocol) ||
    host.username ||
    host.password
  )
    throw Error("Invalid image URL");
  const trusted =
    /(^|\.)(steamstatic\.com|steamcontent\.com|steamusercontent\.com|akamaihd\.net|igdb\.com|steamgriddb\.com|steampowered\.com)$/.test(
      host.hostname,
    );
  const options = {
    redirect: "error" as const,
    signal: AbortSignal.timeout(10000),
  };
  const response =
    trusted && host.protocol === "https:"
      ? await providerFetch(url, options)
      : await publicImage(url, options);
  if (!response.ok || !response.body) throw Error("Image unavailable");
  const reader = response.body.getReader(),
    chunks: Buffer[] = [];
  let size = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > 20971520) {
      await reader.cancel();
      throw Error("Image exceeds 20 MB");
    }
    chunks.push(Buffer.from(value));
  }
  const link = await storeImage(Buffer.concat(chunks));
  await db.imageSource.upsert({
    where: { url },
    update: {},
    create: { url, assetId: link.split("/").pop()! },
  });
  return link;
}

export async function localizeArtwork(data: {
  coverUrl?: string;
  heroUrl?: string;
  logoUrl?: string;
  gallery?: string[];
}) {
  // Retain unavailable source URLs for the next startup retry.
  const local = (url: string) => cacheImage(url).catch(() => url);
  for (const key of ["coverUrl", "heroUrl", "logoUrl"] as const)
    if (data[key]) data[key] = await local(data[key]);
  if (data.gallery) data.gallery = await Promise.all(data.gallery.map(local));
}

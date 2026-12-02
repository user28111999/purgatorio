import { storeImage } from "@/lib/images";
import { sameOrigin } from "@/lib/http";
export async function POST(req: Request) {
  if (!sameOrigin(req)) return new Response(null, { status: 403 });
  try {
    const file = (await req.formData()).get("file");
    if (!(file instanceof File) || file.size > 20971520)
      throw Error("Choose an image under 20 MB");
    return Response.json({
      url: await storeImage(Buffer.from(await file.arrayBuffer())),
    });
  } catch (e) {
    return Response.json({ error: (e as Error).message }, { status: 400 });
  }
}

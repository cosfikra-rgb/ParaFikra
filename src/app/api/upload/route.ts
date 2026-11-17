import { NextRequest, NextResponse } from "next/server";
import { requireStaff } from "@/lib/auth/roles";
import { uploadBuffer } from "@/lib/cloudinary";

export const dynamic = "force-dynamic";

const MAX_FILES = 8;
const MAX_BYTES = 8 * 1024 * 1024; // 8 MB per file

/** POST /api/upload — admin uploads product images → Cloudinary URLs. */
export async function POST(req: NextRequest) {
  const { error, status } = await requireStaff(["admin"]);
  if (error) return NextResponse.json({ error }, { status });

  try {
    const form = await req.formData();
    const files = form.getAll("files").filter((f) => f instanceof File) as File[];
    if (!files.length)
      return NextResponse.json({ error: "Aucun fichier" }, { status: 400 });
    if (files.length > MAX_FILES)
      return NextResponse.json({ error: `Max ${MAX_FILES} fichiers` }, { status: 400 });

    const urls: string[] = [];
    for (const file of files) {
      if (!file.type.startsWith("image/"))
        return NextResponse.json({ error: `${file.name} n'est pas une image` }, { status: 400 });
      if (file.size > MAX_BYTES)
        return NextResponse.json({ error: `${file.name} dépasse 8 Mo` }, { status: 400 });
      const buf = Buffer.from(await file.arrayBuffer());
      const { url } = await uploadBuffer(buf, file.name);
      urls.push(url);
    }
    return NextResponse.json({ urls });
  } catch (e: any) {
    return NextResponse.json({ error: e.message ?? "Upload impossible" }, { status: 500 });
  }
}

import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { requireAdmin } from "@/lib/admin";
// shortcut: reuses the offer upload store like the gallery; a replaced image's old file stays on disk, clean up if uploads grow.
import { saveOfferImageLocal } from "@/lib/offer-images-storage";

/** multipart: file. Returns { url } to save on the page with the rest of the form. */
export async function POST(req: NextRequest) {
  const auth = await requireAdmin();
  if (auth instanceof NextResponse) return auth;
  try {
    const file = (await req.formData()).get("file");
    if (!(file instanceof File)) return NextResponse.json({ error: "No file provided" }, { status: 400 });
    const { publicUrl } = await saveOfferImageLocal(randomUUID(), file);
    return NextResponse.json({ url: publicUrl }, { status: 201 });
  } catch (err) {
    console.error("[POST /api/price-pages/upload]", err);
    return NextResponse.json({ error: err instanceof Error ? err.message : "Upload failed" }, { status: 500 });
  }
}

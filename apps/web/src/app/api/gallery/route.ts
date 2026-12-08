import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { randomUUID } from "node:crypto";
import { createGalleryImage, getAllGalleryImages } from "@icrowd/database/queries";
import { requireAdmin } from "@/lib/admin";
// shortcut: gallery photos reuse the offer upload store (public/uploads/offers/<imageId>/), same as hero slides.
import { saveOfferImageLocal } from "@/lib/offer-images-storage";

export async function GET() {
  const auth = await requireAdmin();
  if (auth instanceof NextResponse) return auth;
  try {
    return NextResponse.json(await getAllGalleryImages());
  } catch (err) {
    console.error("[GET /api/gallery]", err);
    return NextResponse.json({ error: "Failed to load gallery" }, { status: 500 });
  }
}

/** multipart: file (required), caption (optional) */
export async function POST(req: NextRequest) {
  const auth = await requireAdmin();
  if (auth instanceof NextResponse) return auth;
  try {
    const form = await req.formData();
    const file = form.get("file");
    if (!(file instanceof File)) return NextResponse.json({ error: "No file provided" }, { status: 400 });
    const caption = String(form.get("caption") ?? "").trim().slice(0, 120) || null;

    const id = randomUUID();
    const { publicUrl } = await saveOfferImageLocal(id, file);
    const row = await createGalleryImage({ id, imageUrl: publicUrl, caption });
    revalidatePath("/");
    return NextResponse.json(row, { status: 201 });
  } catch (err) {
    console.error("[POST /api/gallery]", err);
    return NextResponse.json({ error: err instanceof Error ? err.message : "Upload failed" }, { status: 500 });
  }
}

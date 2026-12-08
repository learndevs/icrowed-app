import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { deleteGalleryImage, updateGalleryImage } from "@icrowd/database/queries";
import { requireAdmin } from "@/lib/admin";
import { deleteAllOfferImagesForOffer } from "@/lib/offer-images-storage";

type Ctx = { params: Promise<{ id: string }> };

/** JSON: any of { caption, isActive, sortOrder } */
export async function PATCH(req: NextRequest, { params }: Ctx) {
  const auth = await requireAdmin();
  if (auth instanceof NextResponse) return auth;
  try {
    const { id } = await params;
    const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
    if (!body) return NextResponse.json({ error: "Invalid body" }, { status: 400 });

    const data: { caption?: string | null; isActive?: boolean; sortOrder?: number } = {};
    if ("caption" in body) data.caption = String(body.caption ?? "").trim().slice(0, 120) || null;
    if ("isActive" in body) data.isActive = Boolean(body.isActive);
    if ("sortOrder" in body) {
      const n = Number(body.sortOrder);
      if (!Number.isInteger(n)) return NextResponse.json({ error: "sortOrder must be a whole number" }, { status: 400 });
      data.sortOrder = n;
    }

    const row = await updateGalleryImage(id, data);
    if (!row) return NextResponse.json({ error: "Not found" }, { status: 404 });
    revalidatePath("/");
    return NextResponse.json(row);
  } catch (err) {
    console.error("[PATCH /api/gallery/[id]]", err);
    return NextResponse.json({ error: "Failed to update photo" }, { status: 500 });
  }
}

export async function DELETE(_req: NextRequest, { params }: Ctx) {
  const auth = await requireAdmin();
  if (auth instanceof NextResponse) return auth;
  try {
    const { id } = await params;
    const row = await deleteGalleryImage(id);
    if (!row) return NextResponse.json({ error: "Not found" }, { status: 404 });
    // The folder is named after this photo's id, so only its own file goes.
    await deleteAllOfferImagesForOffer(id);
    revalidatePath("/");
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("[DELETE /api/gallery/[id]]", err);
    return NextResponse.json({ error: "Failed to delete photo" }, { status: 500 });
  }
}

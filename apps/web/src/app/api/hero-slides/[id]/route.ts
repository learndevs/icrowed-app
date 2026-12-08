import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { getHeroSlide, updateHeroSlide, deleteHeroSlide } from "@icrowd/database/queries";
import { requireAdmin } from "@/lib/admin";
import { parseHeroSlideBody } from "@/lib/hero-slides";
import { deleteAllOfferImagesForOffer, deleteOfferImageFile } from "@/lib/offer-images-storage";

type Ctx = { params: Promise<{ id: string }> };

export async function PUT(req: NextRequest, { params }: Ctx) {
  const auth = await requireAdmin();
  if (auth instanceof NextResponse) return auth;
  const { id } = await params;
  try {
    const parsed = parseHeroSlideBody(await req.json().catch(() => null));
    if ("error" in parsed) return NextResponse.json({ error: parsed.error }, { status: 400 });
    const existing = await getHeroSlide(id);
    if (!existing) return NextResponse.json({ error: "Not found" }, { status: 404 });
    const slide = await updateHeroSlide(id, parsed.data);
    // Only delete files this slide uploaded itself, never a pasted URL from an offer or /home/hero/*.
    if (existing.imageUrl?.includes(`/uploads/offers/${id}/`) && existing.imageUrl !== parsed.data.imageUrl) {
      await deleteOfferImageFile(existing.imageUrl);
    }
    revalidatePath("/");
    return NextResponse.json(slide);
  } catch (err) {
    console.error("[PUT /api/hero-slides/[id]]", err);
    return NextResponse.json({ error: "Failed to update slide" }, { status: 500 });
  }
}

export async function DELETE(_req: NextRequest, { params }: Ctx) {
  const auth = await requireAdmin();
  if (auth instanceof NextResponse) return auth;
  const { id } = await params;
  try {
    const slide = await deleteHeroSlide(id);
    if (!slide) return NextResponse.json({ error: "Not found" }, { status: 404 });
    await deleteAllOfferImagesForOffer(id);
    revalidatePath("/");
    return NextResponse.json({ success: true });
  } catch (err) {
    console.error("[DELETE /api/hero-slides/[id]]", err);
    return NextResponse.json({ error: "Failed to delete slide" }, { status: 500 });
  }
}

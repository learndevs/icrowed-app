import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { getHeroSlide, updateHeroSlide } from "@icrowd/database/queries";
import { requireAdmin } from "@/lib/admin";
// shortcut: slide images reuse the offer upload store (public/uploads/offers/<slideId>/); give them their own folder if offers cleanup ever scans that dir.
import { deleteOfferImageFile, saveOfferImageLocal } from "@/lib/offer-images-storage";

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireAdmin();
  if (auth instanceof NextResponse) return auth;
  try {
    const { id } = await params;
    const existing = await getHeroSlide(id);
    if (!existing) return NextResponse.json({ error: "Not found" }, { status: 404 });

    const file = (await req.formData()).get("file");
    if (!(file instanceof File)) return NextResponse.json({ error: "No file provided" }, { status: 400 });

    const { publicUrl } = await saveOfferImageLocal(id, file);
    await updateHeroSlide(id, { imageUrl: publicUrl });
    if (existing.imageUrl?.includes(`/uploads/offers/${id}/`) && existing.imageUrl !== publicUrl) {
      await deleteOfferImageFile(existing.imageUrl);
    }

    revalidatePath("/");
    return NextResponse.json({ imageUrl: publicUrl });
  } catch (err) {
    console.error("[POST /api/hero-slides/[id]/image]", err);
    return NextResponse.json({ error: err instanceof Error ? err.message : "Upload failed" }, { status: 500 });
  }
}

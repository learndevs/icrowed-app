import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { deletePricePage, getPricePageById, updatePricePage } from "@icrowd/database/queries";
import { requireAdmin } from "@/lib/admin";
import { isDuplicateSlug, parsePricePageBody, pricePagePath } from "@/lib/price-pages";

type Ctx = { params: Promise<{ id: string }> };

/** Full replace: same body as POST. */
export async function PUT(req: NextRequest, { params }: Ctx) {
  const auth = await requireAdmin();
  if (auth instanceof NextResponse) return auth;
  const { id } = await params;
  let data;
  try {
    data = parsePricePageBody(await req.json().catch(() => null));
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 400 });
  }
  try {
    const before = await getPricePageById(id);
    if (!before) return NextResponse.json({ error: "Not found" }, { status: 404 });
    const row = await updatePricePage(id, data);
    if (!row) return NextResponse.json({ error: "Not found" }, { status: 404 });
    // Old URL too, so a renamed/unpublished page stops serving stale HTML.
    revalidatePath(pricePagePath(before.slug));
    revalidatePath(pricePagePath(row.slug));
    revalidatePath("/prices");
    revalidatePath("/");
    return NextResponse.json(row);
  } catch (err) {
    if (isDuplicateSlug(err)) return NextResponse.json({ error: "A page with this URL slug already exists" }, { status: 409 });
    console.error("[PUT /api/price-pages/[id]]", err);
    return NextResponse.json({ error: "Failed to save page" }, { status: 500 });
  }
}

export async function DELETE(_req: NextRequest, { params }: Ctx) {
  const auth = await requireAdmin();
  if (auth instanceof NextResponse) return auth;
  try {
    const row = await deletePricePage((await params).id);
    if (!row) return NextResponse.json({ error: "Not found" }, { status: 404 });
    revalidatePath(pricePagePath(row.slug));
    revalidatePath("/prices");
    revalidatePath("/");
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("[DELETE /api/price-pages/[id]]", err);
    return NextResponse.json({ error: "Failed to delete page" }, { status: 500 });
  }
}

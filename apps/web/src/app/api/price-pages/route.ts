import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { createPricePage, getAllPricePages } from "@icrowd/database/queries";
import { requireAdmin } from "@/lib/admin";
import { isDuplicateSlug, parsePricePageBody, pricePagePath } from "@/lib/price-pages";

export async function GET() {
  const auth = await requireAdmin();
  if (auth instanceof NextResponse) return auth;
  try {
    return NextResponse.json(await getAllPricePages());
  } catch (err) {
    console.error("[GET /api/price-pages]", err);
    return NextResponse.json({ error: "Failed to load price pages" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const auth = await requireAdmin();
  if (auth instanceof NextResponse) return auth;
  let data;
  try {
    data = parsePricePageBody(await req.json().catch(() => null));
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 400 });
  }
  try {
    const row = await createPricePage(data);
    revalidatePath(pricePagePath(row.slug));
    revalidatePath("/prices");
    revalidatePath("/");
    return NextResponse.json(row, { status: 201 });
  } catch (err) {
    if (isDuplicateSlug(err)) return NextResponse.json({ error: "A page with this URL slug already exists" }, { status: 409 });
    console.error("[POST /api/price-pages]", err);
    return NextResponse.json({ error: "Failed to create page" }, { status: 500 });
  }
}

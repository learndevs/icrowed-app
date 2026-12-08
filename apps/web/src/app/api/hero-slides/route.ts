import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { getAllHeroSlides, createHeroSlide } from "@icrowd/database/queries";
import { requireAdmin } from "@/lib/admin";
import { parseHeroSlideBody } from "@/lib/hero-slides";

export async function GET() {
  const auth = await requireAdmin();
  if (auth instanceof NextResponse) return auth;
  try {
    return NextResponse.json(await getAllHeroSlides());
  } catch (err) {
    console.error("[GET /api/hero-slides]", err);
    return NextResponse.json({ error: "Failed to load slides" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const auth = await requireAdmin();
  if (auth instanceof NextResponse) return auth;
  try {
    const parsed = parseHeroSlideBody(await req.json().catch(() => null));
    if ("error" in parsed) return NextResponse.json({ error: parsed.error }, { status: 400 });
    const slide = await createHeroSlide(parsed.data);
    revalidatePath("/");
    return NextResponse.json(slide, { status: 201 });
  } catch (err) {
    console.error("[POST /api/hero-slides]", err);
    return NextResponse.json({ error: "Failed to create slide" }, { status: 500 });
  }
}

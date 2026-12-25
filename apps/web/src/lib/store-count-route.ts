import { NextRequest, NextResponse } from "next/server";
import { PosSyncError } from "@icrowd/database/queries";
import { requireAdmin, type AdminContext } from "@/lib/admin";

/** Admin check and error replies shared by the store count endpoints. */
export async function storeCountRoute(
  req: NextRequest,
  run: (body: Record<string, unknown>, auth: AdminContext) => Promise<unknown>,
) {
  const auth = await requireAdmin();
  if (auth instanceof NextResponse) return auth;
  try {
    const body = await req.json().catch(() => ({}));
    return NextResponse.json((await run(body ?? {}, auth)) ?? { ok: true });
  } catch (err) {
    if (err instanceof PosSyncError) return NextResponse.json({ error: err.message }, { status: err.status });
    console.error("[store-counts]", err);
    return NextResponse.json({ error: "Try again" }, { status: 500 });
  }
}

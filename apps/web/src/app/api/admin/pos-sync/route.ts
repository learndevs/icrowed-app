import { NextRequest, NextResponse } from "next/server";
import { getPosSyncState, PosSyncError, setPosMode, setPosToken } from "@icrowd/database/queries";
import { requireAdmin } from "@/lib/admin";
import { logAudit } from "@/lib/audit";
import { hashToken } from "@/lib/pos-sync";

/** Body: { token } saves the POS token, { mode: "website" | "pos" } chooses who manages stock. */
export async function PUT(req: NextRequest) {
  const auth = await requireAdmin();
  if (auth instanceof NextResponse) return auth;
  try {
    const body = await req.json().catch(() => ({}));
    let summary: string;
    if (typeof body.token === "string") {
      const token = body.token.trim();
      if (!/^\S{32,200}$/.test(token)) {
        return NextResponse.json({ error: "Paste the whole token from the POS (at least 32 characters)" }, { status: 400 });
      }
      await setPosToken(hashToken(token));
      summary = "POS token replaced";
    } else if (body.mode === "website" || body.mode === "pos") {
      await setPosMode(body.mode);
      summary = `Stock managed by: ${body.mode === "pos" ? "POS" : "website"}`;
    } else {
      return NextResponse.json({ error: "Nothing to change" }, { status: 400 });
    }
    await logAudit({ actor: { userId: auth.userId, email: auth.email }, entityType: "settings", action: "update", summary });
    return NextResponse.json({ mode: (await getPosSyncState()).mode });
  } catch (err) {
    if (err instanceof PosSyncError) return NextResponse.json({ error: err.message }, { status: err.status });
    console.error("[PUT /api/admin/pos-sync]", err);
    return NextResponse.json({ error: "Failed to save" }, { status: 500 });
  }
}

import { NextRequest, NextResponse } from "next/server";
import { claimReferral } from "@icrowd/database/queries";
import { getSessionUser } from "@/lib/session";
import { REFERRAL_CODE_RE } from "@/lib/referrals";

/** Called by the browser after sign-up/login when an invite code was saved from a ?ref= link. */
export async function POST(req: NextRequest) {
  try {
    const user = await getSessionUser();
    if (!user) return NextResponse.json({ error: "Log in first" }, { status: 401 });

    const body = (await req.json().catch(() => null)) as { code?: unknown } | null;
    const code = String(body?.code ?? "").trim().toUpperCase();
    if (!REFERRAL_CODE_RE.test(code)) return NextResponse.json({ ok: false, reason: "Invalid invite code" }, { status: 400 });

    const result = await claimReferral(user.id, code);
    return NextResponse.json(result, { status: result.ok ? 200 : 409 });
  } catch (err) {
    console.error("[POST /api/referrals/claim]", err);
    return NextResponse.json({ error: "Could not apply the invite" }, { status: 500 });
  }
}

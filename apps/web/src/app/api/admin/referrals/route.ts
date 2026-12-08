import { NextRequest, NextResponse } from "next/server";
import { getLoyaltySettings, listReferralsForAdmin, updateLoyaltySettings } from "@icrowd/database/queries";
import { requireAdmin } from "@/lib/admin";
import { logAudit } from "@/lib/audit";
import { parseReferralSettings } from "@/lib/referrals";

export async function GET() {
  const auth = await requireAdmin();
  if (auth instanceof NextResponse) return auth;
  try {
    const [settings, referrals] = await Promise.all([getLoyaltySettings(), listReferralsForAdmin()]);
    return NextResponse.json({ settings, referrals });
  } catch (err) {
    console.error("[GET /api/admin/referrals]", err);
    return NextResponse.json({ error: "Failed to load referrals" }, { status: 500 });
  }
}

export async function PUT(req: NextRequest) {
  const auth = await requireAdmin();
  if (auth instanceof NextResponse) return auth;
  let input;
  try {
    input = parseReferralSettings(await req.json().catch(() => null));
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : "Invalid settings" }, { status: 400 });
  }
  try {
    const before = await getLoyaltySettings();
    const settings = await updateLoyaltySettings(input);
    await logAudit({
      actor: { userId: auth.userId, email: auth.email },
      entityType: "loyalty",
      entityId: "referrals",
      action: "update",
      summary: "Referral settings updated",
      before: {
        referralEnabled: before.referralEnabled,
        referralInviterPoints: before.referralInviterPoints,
        referralFriendPoints: before.referralFriendPoints,
        referralMinOrder: before.referralMinOrder,
      },
      after: input as unknown as Record<string, unknown>,
    });
    return NextResponse.json({ settings });
  } catch (err) {
    console.error("[PUT /api/admin/referrals]", err);
    return NextResponse.json({ error: "Failed to save" }, { status: 500 });
  }
}

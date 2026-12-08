import { NextRequest, NextResponse } from "next/server";
import { db, coupons } from "@icrowd/database";
import { eq } from "drizzle-orm";
import { couponDiscount, couponProblem, normalizeCouponCode } from "@/lib/coupons";

export async function POST(req: NextRequest) {
  try {
    const { code, subtotal } = await req.json();

    if (!code || typeof subtotal !== "number") {
      return NextResponse.json({ error: "code and subtotal are required" }, { status: 400 });
    }

    const coupon = await db.query.coupons.findFirst({
      where: eq(coupons.code, normalizeCouponCode(code)),
    });

    if (!coupon) {
      return NextResponse.json({ valid: false, message: "Coupon code not found" });
    }

    const problem = couponProblem(coupon, subtotal);
    if (problem) return NextResponse.json({ valid: false, message: problem });

    const discount = couponDiscount(coupon, subtotal);

    return NextResponse.json({
      valid: true,
      discount,
      code: coupon.code,
      type: coupon.type,
      value: coupon.value,
      message: `Coupon applied — ${coupon.type === "percent" ? `${coupon.value}% off` : `LKR ${Number(coupon.value).toLocaleString()} off`}`,
    });
  } catch (err) {
    console.error("[POST /api/coupons/validate]", err);
    return NextResponse.json({ error: "Failed to validate coupon" }, { status: 500 });
  }
}

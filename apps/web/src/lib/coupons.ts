// Shared by /api/coupons/validate (preview) and /api/orders (the real charge), so both always agree.

export type CouponLike = {
  type: string;
  value: string | number;
  isActive: boolean;
  expiresAt: Date | string | null;
  maxUses: number | null;
  usedCount: number;
  minOrderAmount: string | number | null;
};

export function normalizeCouponCode(code: unknown): string {
  return String(code ?? "").trim().toUpperCase();
}

/** Why the coupon can't be used on this subtotal, or null if it can. */
export function couponProblem(c: CouponLike, subtotal: number, now = new Date()): string | null {
  if (!c.isActive) return "This coupon is no longer active";
  if (c.expiresAt && new Date(c.expiresAt) < now) return "This coupon has expired";
  if (c.maxUses !== null && c.usedCount >= c.maxUses) return "This coupon has reached its usage limit";
  if (c.minOrderAmount && subtotal < Number(c.minOrderAmount)) {
    return `Minimum order amount is LKR ${Number(c.minOrderAmount).toLocaleString()}`;
  }
  return null;
}

/** LKR off the item subtotal. Never more than the subtotal, never negative. */
export function couponDiscount(c: Pick<CouponLike, "type" | "value">, subtotal: number): number {
  const value = Math.max(0, Number(c.value) || 0);
  const raw = c.type === "percent" ? Math.round((subtotal * Math.min(value, 100)) / 100) : value;
  return Math.max(0, Math.min(raw, subtotal));
}

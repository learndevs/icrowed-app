import { NextRequest, NextResponse } from "next/server";
import {
  db,
  orders,
  orderItems,
  coupons,
  computeDeliveryFeeForType,
  prepareAndReserveOrderItems,
  OrderItemError,
} from "@icrowd/database";
import {
  computeRedemption,
  getLoyaltyBalance,
  getLoyaltySettings,
  lockInventory,
  recordOrderSale,
  redeemPointsForOrder,
  LoyaltyError,
} from "@icrowd/database/queries";
import { and, eq, isNull, lt, or, sql } from "drizzle-orm";
import { requireAdmin } from "@/lib/admin";
import { getSessionUser } from "@/lib/session";
import { getStaffFromSession } from "@/lib/admin-auth";
import { couponDiscount, couponProblem, normalizeCouponCode } from "@/lib/coupons";
import { generateOrderNumber } from "@/lib/utils";
import { sendEmail } from "@/lib/email";
import { orderConfirmationTemplate } from "@/lib/email-templates/orderConfirmation";
import { sendNewOrderAdminNotification } from "@/lib/send-new-order-admin-notification";

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const orderNumber = searchParams.get("orderNumber");

  if (orderNumber) {
    const order = await db.query.orders.findFirst({
      where: eq(orders.orderNumber, orderNumber),
      with: { items: true, statusHistory: true },
    });
    if (!order) return NextResponse.json({ error: "Not found" }, { status: 404 });
    return NextResponse.json(order);
  }

  // Listing all orders is admin-only
  const auth = await requireAdmin();
  if (auth instanceof NextResponse) return auth;

  const allOrders = await db.query.orders.findMany({
    orderBy: (orders, { desc }) => [desc(orders.createdAt)],
    with: { items: true },
    limit: 50,
  });
  return NextResponse.json(allOrders);
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    // The account is always taken from the session, never from the request body.
    const sessionUser = await getSessionUser();
    const userId = sessionUser?.id ?? null;
    const {
      customerName,
      customerEmail,
      customerPhone,
      shippingAddressLine1,
      shippingAddressLine2,
      shippingCity,
      shippingDistrict,
      shippingProvince,
      items,
      paymentMethod,
      deliveryTypeId,
      shippingCost = 0,
      discount = 0,
      couponCode,
      customerNote,
      pointsToRedeem = 0,
    } = body;

    if (Number(pointsToRedeem) > 0 && !userId) {
      return NextResponse.json(
        { error: "Sign in to redeem Crowd points" },
        { status: 401 },
      );
    }

    if (!deliveryTypeId) {
      return NextResponse.json({ error: "deliveryTypeId is required" }, { status: 400 });
    }

    const email = String(customerEmail ?? "").trim();
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json({ error: "A valid email address is required" }, { status: 400 });
    }

    if (!Array.isArray(items) || items.length === 0) {
      return NextResponse.json({ error: "Order must include at least one item" }, { status: 400 });
    }

    // Only staff (manual orders in the admin) may set a discount by hand; customers get coupon + points only.
    const staff = await getStaffFromSession();
    const manualDiscount = staff ? Math.max(0, Number(discount) || 0) : 0;
    const code = couponCode ? normalizeCouponCode(couponCode) : null;

    const orderNumber = generateOrderNumber();

    const { order, preparedItems, subtotal, validatedShippingCost, deliveryType, finalDiscount, total } =
      await db.transaction(async (tx) => {
        await lockInventory(tx); // first: see its comment. Everything below must use tx
        const preparedItems = await prepareAndReserveOrderItems(items, tx);

        const subtotal = preparedItems.reduce(
          (sum, item) => sum + Number(item.unitPrice) * item.quantity,
          0,
        );

        const deliveryResult = await computeDeliveryFeeForType(deliveryTypeId, subtotal, paymentMethod, tx);
        if (!deliveryResult) {
          throw new OrderItemError("Invalid delivery type");
        }

        const { fee: validatedShippingCost, type: deliveryType } = deliveryResult;
        if (Math.abs(Number(shippingCost) - validatedShippingCost) > 0.01) {
          throw new OrderItemError("The delivery fee has changed. Please refresh the page and try again.");
        }

        let redemption = { points: 0, discount: 0 };
        if (userId && Number(pointsToRedeem) > 0) {
          redemption = computeRedemption(
            Number(pointsToRedeem),
            await getLoyaltyBalance(userId, tx),
            subtotal,
            await getLoyaltySettings(tx),
          );
        }

        let couponOff = 0;
        if (code) {
          // Claim one use atomically: a parallel order cannot slip past max_uses.
          const [coupon] = await tx
            .update(coupons)
            .set({ usedCount: sql`${coupons.usedCount} + 1` })
            .where(
              and(
                eq(coupons.code, code),
                or(isNull(coupons.maxUses), lt(coupons.usedCount, coupons.maxUses)),
              ),
            )
            .returning();
          if (!coupon) {
            throw new OrderItemError("This coupon is not valid any more. Please remove it and try again.");
          }
          // usedCount was already bumped; check the rest against the count before this order.
          const problem = couponProblem({ ...coupon, usedCount: coupon.usedCount - 1 }, subtotal);
          if (problem) throw new OrderItemError(problem);
          couponOff = couponDiscount(coupon, subtotal);
          // The customer saw a different amount (coupon edited meanwhile): make them confirm the new one.
          if (!staff && Math.abs(Number(discount) - couponOff) > 0.01) {
            throw new OrderItemError("Your coupon discount has changed. Please re-apply the coupon.");
          }
        }

        const finalDiscount = couponOff + manualDiscount + redemption.discount;
        const total = subtotal + validatedShippingCost - finalDiscount;
        if (total < 0) throw new OrderItemError("Discount exceeds the order total");

        const [inserted] = await tx
          .insert(orders)
          .values({
            orderNumber,
            userId: userId ?? null,
            customerName,
            customerEmail: email,
            customerPhone,
            shippingAddressLine1,
            shippingAddressLine2: shippingAddressLine2 ?? null,
            shippingCity,
            shippingDistrict,
            shippingProvince: shippingProvince ?? null,
            subtotal: String(subtotal),
            shippingCost: String(validatedShippingCost),
            discount: String(finalDiscount),
            loyaltyPointsRedeemed: redemption.points,
            loyaltyDiscount: String(redemption.discount),
            couponCode: code,
            total: String(total),
            paymentMethod,
            deliveryTypeId: deliveryType.id,
            deliveryTypeName: deliveryType.name,
            customerNote: customerNote ?? null,
          })
          .returning();

        if (preparedItems.length > 0) {
          await tx.insert(orderItems).values(
            preparedItems.map((item) => ({
              orderId: inserted.id,
              productId: item.productId,
              variantId: item.variantId,
              productName: item.productName,
              variantName: item.variantName,
              sku: item.sku,
              quantity: item.quantity,
              unitPrice: item.unitPrice,
              subtotal: item.subtotal,
              imageUrl: item.imageUrl,
            })),
          );
        }

        await recordOrderSale(tx, inserted.id, orderNumber);

        if (userId && redemption.points > 0) {
          await redeemPointsForOrder(tx, {
            userId,
            orderId: inserted.id,
            points: redemption.points,
            orderNumber,
          });
        }

        return {
          order: inserted,
          preparedItems,
          subtotal,
          validatedShippingCost,
          deliveryType,
          finalDiscount,
          total,
        };
      });

    // Send order confirmation email (non-blocking)
    if (customerEmail) {
      sendEmail({
        to: customerEmail,
        subject: `Order Confirmed — ${orderNumber}`,
        html: orderConfirmationTemplate({
          customerName,
          orderNumber,
          items: preparedItems.map((i) => ({
            productName: i.productName,
            variantName: i.variantName,
            quantity: i.quantity,
            unitPrice: Number(i.unitPrice),
          })),
          subtotal,
          shippingCost: validatedShippingCost,
          discount: finalDiscount,
          total,
          shippingAddress: [shippingAddressLine1, shippingAddressLine2, shippingCity, shippingDistrict, shippingProvince]
            .filter(Boolean)
            .join(", "),
          paymentMethod,
          appUrl: process.env.NEXT_PUBLIC_APP_URL ?? "",
        }),
      });
    }

    sendNewOrderAdminNotification({
      orderId: order.id,
      orderNumber,
      customerName,
      customerEmail: email,
      total,
      paymentMethod,
    }).catch(() => {});

    return NextResponse.json({ order, orderNumber }, { status: 201 });
  } catch (err) {
    if (err instanceof OrderItemError || err instanceof LoyaltyError) {
      return NextResponse.json({ error: err.message }, { status: 400 });
    }
    console.error("Create order error:", err);
    return NextResponse.json({ error: "Failed to create order. Please try again." }, { status: 500 });
  }
}

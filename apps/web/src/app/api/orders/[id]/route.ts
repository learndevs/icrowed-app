import { NextRequest, NextResponse } from "next/server";
import { db, orders, orderStatusHistory } from "@icrowd/database";
import { eq } from "drizzle-orm";
import {
  awardPointsForOrder,
  lockInventory,
  returnOrderStock,
  returnsStockByDefault,
  reverseOrderLoyalty,
} from "@icrowd/database/queries";
import { requireAdmin } from "@/lib/admin";
import { logAudit } from "@/lib/audit";
import { sendEmail } from "@/lib/email";
import { orderShippedTemplate } from "@/lib/email-templates/orderShipped";
import { orderDeliveredTemplate } from "@/lib/email-templates/orderDelivered";
import { sendOrderConfirmedEmail } from "@/lib/send-order-confirmed-email";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const order = await db.query.orders.findFirst({
      where: eq(orders.id, id),
      with: { items: true, statusHistory: { orderBy: (h, { desc }) => [desc(h.createdAt)] } },
    });
    if (!order) return NextResponse.json({ error: "Not found" }, { status: 404 });
    return NextResponse.json(order);
  } catch (err) {
    console.error("[GET /api/orders/[id]]", err);
    return NextResponse.json({ error: "Failed to fetch order" }, { status: 500 });
  }
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin();
  if (auth instanceof NextResponse) return auth;

  try {
    const { id } = await params;
    const body = await req.json();
    const { status, trackingNumber, courierName, adminNote, changedBy, returnStock } = body;

    const updateData: Record<string, unknown> = { updatedAt: new Date() };
    if (status !== undefined)         updateData.status = status;
    if (trackingNumber !== undefined) updateData.trackingNumber = trackingNumber || null;
    if (courierName !== undefined)    updateData.courierName = courierName || null;
    if (adminNote !== undefined)      updateData.adminNote = adminNote || null;
    if (status === "delivered")       updateData.deliveredAt = new Date();

    const ended = status === "cancelled" || status === "refunded";
    const { before, updated } = await db.transaction(async (tx) => {
      await lockInventory(tx);
      const before = await tx.query.orders.findFirst({ where: eq(orders.id, id) });
      if (!before) return { before, updated: undefined };
      if (status !== undefined && !ended && before.stockReturnedAt) return { before, updated: null };

      const [updated] = await tx.update(orders).set(updateData).where(eq(orders.id, id)).returning();
      if (ended && status !== before.status && (returnStock ?? returnsStockByDefault(before.status))) {
        await returnOrderStock(tx, id, before.status);
      }
      return { before, updated };
    });

    if (updated === null) {
      return NextResponse.json(
        { error: "This order's items were put back in stock, so it can't be reopened. Create a new order instead." },
        { status: 409 },
      );
    }
    if (!updated) return NextResponse.json({ error: "Not found" }, { status: 404 });

    // Record status change in history when status actually changed
    if (status !== undefined) {
      await db.insert(orderStatusHistory).values({
        orderId: id,
        status,
        note: adminNote ?? null,
        changedBy: changedBy ?? null,
      });
    }

    // Loyalty: credit points on delivery, undo them on cancellation / refund
    if (status !== undefined && status !== before?.status) {
      try {
        if (status === "delivered") {
          await awardPointsForOrder(id);
        } else if (ended) {
          await reverseOrderLoyalty(id);
        }
      } catch (err) {
        console.error("[loyalty] order status hook failed", err);
      }
    }

    // Send status-driven emails (non-blocking)
    const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "";
    if (
      status === "confirmed" &&
      before?.status !== "confirmed" &&
      updated.customerEmail
    ) {
      void sendOrderConfirmedEmail(id);
    }

    if (updated.customerEmail) {
      if (status === "shipped") {
        sendEmail({
          to: updated.customerEmail,
          subject: `Your order ${updated.orderNumber} has been shipped!`,
          html: orderShippedTemplate({
            customerName: updated.customerName ?? "Customer",
            orderNumber: updated.orderNumber,
            courierName: updated.courierName,
            trackingNumber: updated.trackingNumber,
            estimatedDelivery: updated.estimatedDeliveryDate
              ? new Date(updated.estimatedDeliveryDate).toLocaleDateString("en-LK", {
                  weekday: "long",
                  year: "numeric",
                  month: "long",
                  day: "numeric",
                })
              : null,
            appUrl,
          }),
        });
      } else if (status === "delivered") {
        sendEmail({
          to: updated.customerEmail,
          subject: `Your order ${updated.orderNumber} has been delivered!`,
          html: orderDeliveredTemplate({
            customerName: updated.customerName ?? "Customer",
            orderNumber: updated.orderNumber,
            appUrl,
          }),
        });
      }
    }

    await logAudit({
      actor: { userId: auth.userId, email: auth.email },
      entityType: "order",
      entityId: id,
      action: status !== undefined ? "status_change" : "update",
      summary:
        status !== undefined
          ? `Order ${updated.orderNumber} → ${status}`
          : `Order ${updated.orderNumber} updated`,
      before: before
        ? {
            status: before.status,
            trackingNumber: before.trackingNumber,
            courierName: before.courierName,
            adminNote: before.adminNote,
          }
        : null,
      after: {
        status: updated.status,
        trackingNumber: updated.trackingNumber,
        courierName: updated.courierName,
        adminNote: updated.adminNote,
      },
    });

    return NextResponse.json(updated);
  } catch (err) {
    console.error("[PATCH /api/orders/[id]]", err);
    return NextResponse.json({ error: "Failed to update order" }, { status: 500 });
  }
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin();
  if (auth instanceof NextResponse) return auth;

  try {
    const { id } = await params;
    const before = await db.query.orders.findFirst({
      where: eq(orders.id, id),
      with: { items: true },
    });

    if (!before) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }

    await db.transaction(async (tx) => {
      await lockInventory(tx);
      const current = await tx.query.orders.findFirst({ where: eq(orders.id, id) });
      if (current && returnsStockByDefault(current.status)) await returnOrderStock(tx, id, current.status);
      await tx.delete(orders).where(eq(orders.id, id));
    });

    await logAudit({
      actor: { userId: auth.userId, email: auth.email },
      entityType: "order",
      entityId: id,
      action: "delete",
      summary: `Order ${before.orderNumber} deleted`,
      before: {
        orderNumber: before.orderNumber,
        status: before.status,
        customerName: before.customerName,
        customerEmail: before.customerEmail,
        total: before.total,
        paymentMethod: before.paymentMethod,
      },
      after: null,
    });

    return NextResponse.json({ success: true });
  } catch (err) {
    console.error("[DELETE /api/orders/[id]]", err);
    return NextResponse.json({ error: "Failed to delete order" }, { status: 500 });
  }
}

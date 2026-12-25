import { NextRequest, NextResponse } from "next/server";
import { stripe } from "@/lib/stripe";
import { db, orders, orderStatusHistory } from "@icrowd/database";
import { eq, sql } from "drizzle-orm";
import Stripe from "stripe";
import { sendEmail } from "@/lib/email";
import { paymentConfirmedTemplate } from "@/lib/email-templates/paymentConfirmed";

export async function POST(req: NextRequest) {
  const signature = req.headers.get("stripe-signature");
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET!;

  if (!signature) {
    return NextResponse.json({ error: "No signature" }, { status: 400 });
  }

  let event: Stripe.Event;
  const body = await req.text();

  try {
    event = stripe.webhooks.constructEvent(body, signature, webhookSecret);
  } catch (err) {
    console.error("Webhook signature verification failed:", err);
    return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
  }

  try {
    switch (event.type) {
      case "checkout.session.completed": {
        const session = event.data.object as Stripe.Checkout.Session;
        const orderNumber = session.metadata?.orderNumber;
        if (orderNumber) {
          const [updated] = await db
            .update(orders)
            // Paid after it was cancelled: stays cancelled (its stock is back), so staff can refund it.
            .set({ paymentStatus: "paid", status: sql`case when ${orders.status} = 'cancelled' then ${orders.status} else 'confirmed' end` })
            .where(eq(orders.orderNumber, orderNumber))
            .returning();

          if (updated?.customerEmail) {
            sendEmail({
              to: updated.customerEmail,
              subject: `Payment Confirmed — ${orderNumber}`,
              html: paymentConfirmedTemplate({
                customerName: updated.customerName ?? "Customer",
                orderNumber,
                total: updated.total,
                appUrl: process.env.NEXT_PUBLIC_APP_URL ?? "",
              }),
            });
          }
        }
        break;
      }
      case "payment_intent.payment_failed": {
        const intent = event.data.object as Stripe.PaymentIntent;
        const orderRef = intent.metadata?.orderNumber;
        if (orderRef) {
          await db
            .update(orders)
            .set({ paymentStatus: "failed" })
            .where(eq(orders.orderNumber, orderRef));
        }
        break;
      }
    }
    return NextResponse.json({ received: true });
  } catch (err) {
    console.error("Webhook handler error:", err);
    return NextResponse.json({ error: "Webhook handler failed" }, { status: 500 });
  }
}

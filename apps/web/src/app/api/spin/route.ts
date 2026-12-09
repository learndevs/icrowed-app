import { NextResponse } from "next/server";
import { randomInt } from "node:crypto";
import { getOrCreateStoreSettings } from "@icrowd/database";
import { freeDeliveryCouponValue, getSpinPlay, playSpin, type SpinPlayRow } from "@icrowd/database/queries";
import { getSessionUser } from "@/lib/session";
import { SPIN_SEGMENTS, pickSpinSegment, spinOddsOrDefault, spinPeriod } from "@/lib/spin-game";

export const dynamic = "force-dynamic";

function view(play: SpinPlayRow | null) {
  return play && { segment: play.segment, prize: play.prize, points: play.points, couponCode: play.couponCode };
}

export async function GET() {
  try {
    const settings = await getOrCreateStoreSettings();
    if (!settings.spinGameEnabled) return NextResponse.json({ enabled: false });
    const user = await getSessionUser();
    const play = user ? await getSpinPlay(user.id, spinPeriod()) : null;
    return NextResponse.json({ enabled: true, loggedIn: Boolean(user), play: view(play) });
  } catch (err) {
    console.error("[GET /api/spin]", err);
    return NextResponse.json({ error: "Could not load the game" }, { status: 500 });
  }
}

export async function POST() {
  try {
    const settings = await getOrCreateStoreSettings();
    if (!settings.spinGameEnabled) {
      return NextResponse.json({ error: "The game is not running right now" }, { status: 403 });
    }
    const user = await getSessionUser();
    if (!user) return NextResponse.json({ error: "Log in to spin" }, { status: 401 });

    const period = spinPeriod();
    const existing = await getSpinPlay(user.id, period);
    if (existing) {
      return NextResponse.json({ error: "You already spun this month", play: view(existing) }, { status: 409 });
    }

    const segment = pickSpinSegment(randomInt(1_000_000) / 1_000_000, randomInt(1_000_000) / 1_000_000, spinOddsOrDefault(settings.spinOdds));
    const s = SPIN_SEGMENTS[segment];
    const isDelivery = s.prize === "free_delivery";
    const play = await playSpin({
      userId: user.id,
      period,
      segment,
      prize: s.prize,
      points: s.points,
      couponCode: isDelivery ? `SPIN-${randomInt(36 ** 6).toString(36).toUpperCase().padStart(6, "0")}` : null,
      couponValue: isDelivery ? await freeDeliveryCouponValue() : 0,
    });
    // Lost a race with a parallel request: return the play that won it.
    if (!play) {
      return NextResponse.json(
        { error: "You already spun this month", play: view(await getSpinPlay(user.id, period)) },
        { status: 409 },
      );
    }
    return NextResponse.json({ play: view(play) });
  } catch (err) {
    console.error("[POST /api/spin]", err);
    return NextResponse.json({ error: "Spin failed, please try again" }, { status: 500 });
  }
}

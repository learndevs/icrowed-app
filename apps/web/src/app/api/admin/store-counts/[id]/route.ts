import { NextRequest } from "next/server";
import {
  discardStoreCount,
  getProfile,
  getStoreCount,
  PosSyncError,
  recordCountScan,
  removeCountLine,
  submitStoreCount,
} from "@icrowd/database/queries";
import { storeCountRoute } from "@/lib/store-count-route";
import { logAudit } from "@/lib/audit";

type Ctx = { params: Promise<{ id: string }> };
const UUID = /^[0-9a-f]{8}-([0-9a-f]{4}-){3}[0-9a-f]{12}$/i;

async function countId(ctx: Ctx) {
  const id = Number((await ctx.params).id);
  if (!Number.isInteger(id) || id < 1 || id > 2_147_483_647) throw new PosSyncError("Count not found", 404);
  return id;
}

/** The lines as they are now (another phone may be adding to the same count). */
export async function GET(req: NextRequest, ctx: Ctx) {
  return storeCountRoute(req, async () => {
    const count = await getStoreCount(await countId(ctx));
    if (!count) throw new PosSyncError("Count not found", 404);
    return { status: count.status, lines: count.lines };
  });
}

/** One scan: { id, code, quantity, set? }. `id` is a UUID from the phone, so a retry counts once. */
export async function POST(req: NextRequest, ctx: Ctx) {
  return storeCountRoute(req, async (body) => {
    const { id, code, quantity } = body;
    if (typeof id !== "string" || !UUID.test(id)) throw new PosSyncError("Bad scan id");
    if (typeof code !== "string" || !code.trim() || code.length > 60) throw new PosSyncError("Scan or type a code");
    if (typeof quantity !== "number" || !Number.isFinite(quantity) || quantity < 0 || quantity > 100_000) {
      throw new PosSyncError("Quantity must be between 0 and 100,000");
    }
    return recordCountScan(await countId(ctx), { id, code, quantity, set: body.set === true });
  });
}

/** Submit: { full }. */
export async function PUT(req: NextRequest, ctx: Ctx) {
  return storeCountRoute(req, async (body, auth) => {
    const id = await countId(ctx);
    const profile = await getProfile(auth.userId);
    // The POS gets the staff name, not their email address.
    await submitStoreCount(id, { full: body.full === true, by: profile?.fullName || "Staff", byEmail: auth.email });
    await logAudit({
      actor: { userId: auth.userId, email: auth.email },
      entityType: "inventory",
      entityId: String(id),
      action: "stock_adjust",
      summary: `Store count ${id} submitted${body.full === true ? " (full)" : ""}`,
    });
  });
}

/** { code } removes a line; without it the whole draft is discarded. */
export async function DELETE(req: NextRequest, ctx: Ctx) {
  return storeCountRoute(req, async (body) => {
    const id = await countId(ctx);
    if (typeof body.code === "string") await removeCountLine(id, body.code);
    else await discardStoreCount(id);
  });
}

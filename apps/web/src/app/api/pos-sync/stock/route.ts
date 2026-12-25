import { NextRequest, NextResponse } from "next/server";
import { applyPosStockPush } from "@icrowd/database/queries";
import { BadPush, MAX_ITEMS, parseStockPush } from "@/lib/pos-sync";
import { posSyncRoute } from "@/lib/pos-sync-route";

export async function POST(req: NextRequest) {
  let tooMany = false;
  const res = await posSyncRoute(req, { whilePaused: false }, async () => {
    const body = await req.json().catch(() => {
      throw new BadPush("Not valid JSON");
    });
    if (Array.isArray(body?.items) && body.items.length > MAX_ITEMS) {
      tooMany = true;
      return null;
    }
    return { ok: true, unknownCodes: await applyPosStockPush(parseStockPush(body)) };
  });
  return tooMany ? NextResponse.json({ error: `At most ${MAX_ITEMS} items` }, { status: 413 }) : res;
}

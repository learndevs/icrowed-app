import { NextRequest, NextResponse } from "next/server";
import { getPosSyncState, PosSyncError } from "@icrowd/database/queries";
import { BadPush, tokenMatches } from "./pos-sync";

type State = Awaited<ReturnType<typeof getPosSyncState>>;

/** Token check, "paused" check and error replies shared by the three /api/pos-sync endpoints. */
export async function posSyncRoute(
  req: NextRequest,
  opts: { whilePaused: boolean },
  run: (state: State) => Promise<unknown>,
): Promise<NextResponse> {
  try {
    const state = await getPosSyncState();
    if (!tokenMatches(req.headers.get("authorization"), state.tokenHash)) {
      return NextResponse.json({ error: "Wrong token" }, { status: 401 });
    }
    if (state.mode !== "pos" && !opts.whilePaused) {
      return NextResponse.json({ error: "PAUSED" }, { status: 409 });
    }
    return NextResponse.json(await run(state), { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    if (err instanceof BadPush) return NextResponse.json({ error: err.message }, { status: 400 });
    if (err instanceof PosSyncError) return NextResponse.json({ error: err.message }, { status: err.status });
    console.error("[pos-sync]", err);
    return NextResponse.json({ error: "Try again later" }, { status: 500 });
  }
}

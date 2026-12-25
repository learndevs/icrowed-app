import { NextRequest } from "next/server";
import { listPosEvents } from "@icrowd/database/queries";
import { eventRange } from "@/lib/pos-sync";
import { posSyncRoute } from "@/lib/pos-sync-route";

export async function GET(req: NextRequest) {
  return posSyncRoute(req, { whilePaused: false }, async (state) => {
    const q = req.nextUrl.searchParams;
    const { after, limit } = eventRange(q.get("after"), q.get("limit"));
    const { events, latestSeq } = await listPosEvents(after, limit);
    return {
      streamId: state.streamId,
      latestSeq,
      events: events.map((e) => ({
        seq: e.seq,
        id: e.id,
        type: e.type,
        at: e.at.toISOString(),
        reference: e.reference,
        ...(e.type === "COUNT" ? { location: e.location, full: e.fullCount, by: e.countedBy } : {}),
        lines: e.lines,
      })),
    };
  });
}

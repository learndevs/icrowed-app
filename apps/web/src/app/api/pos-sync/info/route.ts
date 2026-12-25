import { NextRequest } from "next/server";
import { getOrCreateStoreSettings } from "@icrowd/database";
import { latestPosSeq } from "@icrowd/database/queries";
import { posSyncRoute } from "@/lib/pos-sync-route";

export async function GET(req: NextRequest) {
  return posSyncRoute(req, { whilePaused: true }, async (state) => {
    const settings = await getOrCreateStoreSettings();
    return {
      protocol: 1,
      name: settings.storeName,
      currency: settings.currency,
      state: state.mode === "pos" ? "READY" : "PAUSED",
      streamId: state.streamId,
      latestSeq: await latestPosSeq(),
    };
  });
}

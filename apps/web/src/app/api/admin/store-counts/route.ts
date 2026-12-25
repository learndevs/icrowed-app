import { NextRequest } from "next/server";
import { openStoreCount } from "@icrowd/database/queries";
import { storeCountRoute } from "@/lib/store-count-route";

/** { location } → { id } of the open count there. */
export async function POST(req: NextRequest) {
  return storeCountRoute(req, async (body, auth) => ({ id: await openStoreCount(String(body.location ?? ""), auth.email) }));
}

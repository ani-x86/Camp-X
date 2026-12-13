import { NextResponse, type NextRequest } from "next/server";
import { refreshPriceStats } from "@/lib/db/price-stats";
import { getEnv } from "@/lib/env";
import { err, ok } from "@/lib/types/result";

export async function GET(request: NextRequest): Promise<NextResponse> {
  const env = getEnv();
  const authHeader = request.headers.get("authorization");
  if (authHeader !== `Bearer ${env.CRON_SECRET}`) {
    return NextResponse.json(err("UNAUTHORIZED", "Invalid cron secret"), { status: 401 });
  }

  const categoriesUpdated = await refreshPriceStats();
  return NextResponse.json(ok({ categoriesUpdated }), { status: 200 });
}

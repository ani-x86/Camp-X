import { NextResponse, type NextRequest } from "next/server";
import { getEnv } from "@/lib/env";
import { recordKpiEvent } from "@/lib/kpi";
import { detectStaleDisputes, expireStaleTrades } from "@/lib/services/trade-service";
import { err, ok } from "@/lib/types/result";

export async function GET(request: NextRequest): Promise<NextResponse> {
  const env = getEnv();
  const authHeader = request.headers.get("authorization");
  if (authHeader !== `Bearer ${env.CRON_SECRET}`) {
    return NextResponse.json(err("UNAUTHORIZED", "Invalid cron secret"), { status: 401 });
  }

  const now = new Date();
  const [expired, disputed] = await Promise.all([
    expireStaleTrades(now),
    detectStaleDisputes(now),
  ]);

  if (expired > 0) {
    await recordKpiEvent("trade_expired");
  }

  return NextResponse.json(ok({ expired, disputed }), { status: 200 });
}

import { prisma } from "@/lib/db/prisma";

export const KPI_EVENT_TYPES = [
  "onboarding_completed",
  "listing_created",
  "grab",
  "leave",
  "meetup_confirmed",
  "trade_completed",
  "trade_expired",
] as const;

export type KpiEventType = (typeof KPI_EVENT_TYPES)[number];

export async function recordKpiEvent(eventType: KpiEventType): Promise<void> {
  try {
    await prisma.kpiEvent.create({
      data: { eventType },
    });
  } catch {
    // KPI recording is non-critical and must never break user flows
  }
}

export async function getKpiSummary(days = 30): Promise<Record<KpiEventType, number>> {
  const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
  const grouped = await prisma.kpiEvent.groupBy({
    by: ["eventType"],
    where: { createdAt: { gte: since } },
    _count: { _all: true },
  });

  const summary: Record<KpiEventType, number> = {
    onboarding_completed: 0,
    listing_created: 0,
    grab: 0,
    leave: 0,
    meetup_confirmed: 0,
    trade_completed: 0,
    trade_expired: 0,
  };

  for (const row of grouped) {
    if (row.eventType in summary) {
      summary[row.eventType as KpiEventType] = row._count._all;
    }
  }
  return summary;
}

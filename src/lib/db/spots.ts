import { unstable_cache } from "next/cache";
import { prisma } from "@/lib/db/prisma";

export interface ActiveMeetingSpotDto {
  id: string;
  name: string;
  imageUrl: string;
  sortOrder: number;
}

export const getActiveMeetingSpots = unstable_cache(
  async (): Promise<ActiveMeetingSpotDto[]> => {
    return prisma.meetingSpot.findMany({
      where: { isActive: true },
      select: {
        id: true,
        name: true,
        imageUrl: true,
        sortOrder: true,
      },
      orderBy: { sortOrder: "asc" },
    });
  },
  ["active-meeting-spots"],
  { tags: ["spots"] },
);

export async function isSpotActive(spotId: string): Promise<boolean> {
  const spot = await prisma.meetingSpot.findFirst({
    where: { id: spotId, isActive: true },
    select: { id: true },
  });
  return spot !== null;
}

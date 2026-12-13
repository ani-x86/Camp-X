import { z } from "zod";

const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;
const IST_OFFSET_MINUTES = 330;

export function isWithinCampusMeetupWindow(meetAt: Date, now: Date = new Date()): boolean {
  if (Number.isNaN(meetAt.getTime())) {
    return false;
  }
  if (meetAt.getTime() <= now.getTime()) {
    return false;
  }
  if (meetAt.getTime() > now.getTime() + SEVEN_DAYS_MS) {
    return false;
  }

  const istDate = new Date(meetAt.getTime() + IST_OFFSET_MINUTES * 60 * 1000);
  const istHour = istDate.getUTCHours();
  const istMinute = istDate.getUTCMinutes();
  const totalMinutes = istHour * 60 + istMinute;

  return totalMinutes >= 8 * 60 && totalMinutes <= 18 * 60;
}

export const grabSchema = z
  .object({
    listingId: z.string().uuid("Invalid listing ID"),
  })
  .strict();

export const confirmTradeSchema = z
  .object({
    tradeId: z.string().uuid("Invalid trade ID"),
  })
  .strict();

export const tradesTabSchema = z.enum(["active", "history", "sales"]);
export type TradesTab = z.infer<typeof tradesTabSchema>;

export const leaveSchema = z
  .object({
    tradeId: z.string().uuid("Invalid trade ID"),
    reason: z.string().trim().max(300, "Reason must be at most 300 characters").optional(),
  })
  .strict();

export const proposeMeetupSchema = z
  .object({
    tradeId: z.string().uuid("Invalid trade ID"),
    spotId: z.string().uuid("Select a valid meeting spot"),
    meetAt: z.coerce.date(),
  })
  .strict()
  .refine((data) => isWithinCampusMeetupWindow(data.meetAt), {
    message: "Meetup must be within the next 7 days between 08:00 and 18:00 IST",
    path: ["meetAt"],
  });

export const respondMeetupSchema = z
  .object({
    tradeId: z.string().uuid("Invalid trade ID"),
    decision: z.enum(["accept", "counter"]),
    spotId: z.string().uuid("Select a valid meeting spot").optional(),
    meetAt: z.coerce.date().optional(),
  })
  .strict()
  .superRefine((data, ctx) => {
    if (data.decision === "counter") {
      if (!data.spotId) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Select a meeting spot for counter-proposal",
          path: ["spotId"],
        });
      }
      if (!data.meetAt || !isWithinCampusMeetupWindow(data.meetAt)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Counter meetup must be within 7 days between 08:00 and 18:00 IST",
          path: ["meetAt"],
        });
      }
    }
  });

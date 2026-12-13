import { NextResponse, type NextRequest } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { isOnboardedUser } from "@/lib/authz";
import { findUserNotifications, markAllNotificationsRead } from "@/lib/db/notifications";
import { err, ok } from "@/lib/types/result";

export async function GET(request: NextRequest): Promise<NextResponse> {
  const user = await getSessionUser();
  if (!isOnboardedUser(user)) {
    return NextResponse.json(err("UNAUTHORIZED", "Authentication required"), {
      status: 401,
      headers: { "Cache-Control": "no-store" },
    });
  }

  const afterParam = request.nextUrl.searchParams.get("after");
  const afterDate =
    afterParam && !Number.isNaN(Date.parse(afterParam)) ? new Date(afterParam) : undefined;

  const data = await findUserNotifications(user.id, afterDate, 20);
  return NextResponse.json(ok(data), {
    status: 200,
    headers: { "Cache-Control": "no-store" },
  });
}

export async function PATCH(): Promise<NextResponse> {
  const user = await getSessionUser();
  if (!isOnboardedUser(user)) {
    return NextResponse.json(err("UNAUTHORIZED", "Authentication required"), {
      status: 401,
      headers: { "Cache-Control": "no-store" },
    });
  }

  await markAllNotificationsRead(user.id);
  return NextResponse.json(ok({ markedRead: true }), {
    status: 200,
    headers: { "Cache-Control": "no-store" },
  });
}

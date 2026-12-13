import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { isOnboardedUser } from "@/lib/authz";
import { createListingUploadSignature } from "@/lib/cloudinary";
import { checkUploadSignRateLimit } from "@/lib/ratelimit";
import { err, ok } from "@/lib/types/result";

export async function POST(): Promise<NextResponse> {
  const user = await getSessionUser();
  if (!isOnboardedUser(user)) {
    return NextResponse.json(err("UNAUTHORIZED", "Authentication required"), {
      status: 401,
      headers: { "Cache-Control": "no-store" },
    });
  }

  const rate = await checkUploadSignRateLimit(user.id);
  if (!rate.allowed) {
    return NextResponse.json(err("RATE_LIMITED", "Too many upload requests. Try again shortly."), {
      status: 429,
      headers: { "Cache-Control": "no-store" },
    });
  }

  const signed = createListingUploadSignature();
  return NextResponse.json(ok(signed), {
    status: 200,
    headers: { "Cache-Control": "no-store" },
  });
}

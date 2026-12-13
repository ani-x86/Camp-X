import { NextResponse, type NextRequest } from "next/server";
import { deleteCloudinaryAssets } from "@/lib/cloudinary";
import { deleteListingImageRows, findExpiredRemovedListingImages } from "@/lib/db/listings";
import { getEnv } from "@/lib/env";
import { err, ok } from "@/lib/types/result";

const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;

export async function GET(request: NextRequest): Promise<NextResponse> {
  const env = getEnv();
  const authHeader = request.headers.get("authorization");
  if (authHeader !== `Bearer ${env.CRON_SECRET}`) {
    return NextResponse.json(err("UNAUTHORIZED", "Invalid cron secret"), { status: 401 });
  }

  const cutoff = new Date(Date.now() - THIRTY_DAYS_MS);
  const expiredImages = await findExpiredRemovedListingImages(cutoff, 100);
  if (expiredImages.length === 0) {
    return NextResponse.json(ok({ deleted: 0 }), { status: 200 });
  }

  const deletedCount = await deleteCloudinaryAssets(
    expiredImages.map((img) => img.cloudinaryPublicId),
  );
  await deleteListingImageRows(expiredImages.map((img) => img.id));

  return NextResponse.json(ok({ deleted: deletedCount }), { status: 200 });
}

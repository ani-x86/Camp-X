import fs from "node:fs";
import path from "node:path";
import { PrismaClient } from "@prisma/client";
import { formatSpotNameFromFilename } from "../src/lib/constants";

const prisma = new PrismaClient();

const IMAGE_EXTENSIONS = new Set([".png", ".jpg", ".jpeg", ".webp"]);

async function main(): Promise<void> {
  const spotsDir = path.resolve(process.cwd(), "public", "spots");
  if (!fs.existsSync(spotsDir)) {
    throw new Error(`Spots directory not found: ${spotsDir}`);
  }

  const files = fs
    .readdirSync(spotsDir)
    .filter((file) => IMAGE_EXTENSIONS.has(path.extname(file).toLowerCase()))
    .sort((a, b) => a.localeCompare(b));

  if (files.length === 0) {
    throw new Error("No spot images found in public/spots");
  }

  for (let index = 0; index < files.length; index += 1) {
    const file = files[index];
    if (!file) {
      continue;
    }
    const name = formatSpotNameFromFilename(file);
    const imageUrl = `/spots/${file}`;

    await prisma.meetingSpot.upsert({
      where: { name },
      update: { imageUrl, sortOrder: index, isActive: true },
      create: { name, imageUrl, sortOrder: index, isActive: true },
    });
  }

  console.log(`Seeded ${files.length} meeting spots from public/spots.`);
}

main()
  .catch((error: unknown) => {
    const message = error instanceof Error ? error.message : "Unknown seed error";
    console.error(`Seed failed: ${message}`);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

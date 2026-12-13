import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main(): Promise<void> {
  const prn = process.argv[2]?.trim();
  if (!prn || !/^[0-9]{9}$/.test(prn)) {
    console.error("Usage: pnpm admin:promote <9-digit-PRN>");
    process.exitCode = 1;
    return;
  }

  const user = await prisma.user.findUnique({
    where: { prn },
    select: { id: true, role: true },
  });

  if (!user) {
    console.error(`No user found with PRN ${prn}`);
    process.exitCode = 1;
    return;
  }

  if (user.role === "admin") {
    console.log(`User ${prn} is already an admin.`);
    return;
  }

  await prisma.$transaction([
    prisma.user.update({
      where: { id: user.id },
      data: { role: "admin" },
    }),
    prisma.auditLog.create({
      data: {
        action: "admin.promote",
        target: `user:${user.id}`,
        meta: { prn },
      },
    }),
  ]);

  console.log(`Promoted PRN ${prn} to admin.`);
}

main()
  .catch((error: unknown) => {
    const message = error instanceof Error ? error.message : "Unknown error";
    console.error(`Promote failed: ${message}`);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

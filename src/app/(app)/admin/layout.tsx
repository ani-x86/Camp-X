import { redirect } from "next/navigation";
import { requireOnboardedUser } from "@/lib/auth";

export default async function AdminLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>): Promise<React.JSX.Element> {
  const user = await requireOnboardedUser();
  if (user.role !== "admin") {
    redirect("/dashboard");
  }
  return <>{children}</>;
}

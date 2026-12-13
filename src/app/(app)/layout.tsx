import { AppShell } from "@/components/app-shell";
import { requireOnboardedUser } from "@/lib/auth";

export default async function AppLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>): Promise<React.JSX.Element> {
  const user = await requireOnboardedUser();
  return <AppShell isAdmin={user.role === "admin"}>{children}</AppShell>;
}

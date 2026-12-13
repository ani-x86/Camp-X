import { redirect } from "next/navigation";
import { requireOnboardedUser } from "@/lib/auth";
import { COLLEGE_DISPLAY_NAME } from "@/lib/constants";
import { findOwnProfileById } from "@/lib/db/users";
import { toOwnProfileDto } from "@/lib/mappers/user";
import { ProfileForms } from "./profile-forms";

export default async function ProfilePage(): Promise<React.JSX.Element> {
  const session = await requireOnboardedUser();
  const row = await findOwnProfileById(session.id);
  if (!row) {
    redirect("/login");
  }
  const profile = toOwnProfileDto(row);

  const details: Array<{ label: string; value: string }> = [
    { label: "Full Name", value: profile.fullName },
    { label: "PRN", value: profile.prn },
    { label: "Roll No", value: String(profile.rollNo) },
    { label: "Branch", value: `${profile.branchName} (${profile.branchCode})` },
    { label: "Year", value: `Year ${profile.year}` },
    { label: "Batch", value: `${profile.joinYear}–${profile.endYear}` },
    { label: "College", value: COLLEGE_DISPLAY_NAME },
    { label: "Local Guardian", value: profile.localGuardianName ?? "—" },
  ];

  return (
    <section className="space-y-6">
      <header className="space-y-1">
        <h1 className="font-mono text-2xl font-bold tracking-tight">Profile</h1>
        <p className="text-sm text-[var(--text-muted)]">
          Institute details are read-only. Update your mobile number or password below.
        </p>
      </header>

      <dl className="grid gap-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 sm:grid-cols-2 lg:grid-cols-4">
        {details.map((item) => (
          <div key={item.label} className="space-y-1">
            <dt className="text-xs font-medium uppercase tracking-wide text-[var(--text-muted)]">
              {item.label}
            </dt>
            <dd className="text-sm font-medium">{item.value}</dd>
          </div>
        ))}
      </dl>

      <ProfileForms currentPhone={profile.phone} />
    </section>
  );
}

import { requireSessionUser } from "@/lib/auth";
import { PhoneForm } from "./phone-form";

export default async function OnboardingPhonePage(): Promise<React.JSX.Element> {
  await requireSessionUser();

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[var(--bg-canvas)] px-4 py-10 text-[var(--text-primary)]">
      <div className="w-full max-w-md rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 shadow-sm">
        <p className="font-mono text-xs font-medium uppercase tracking-wider text-[var(--accent-primary)]">
          Step 2 of 2
        </p>
        <h1 className="mt-1 font-mono text-2xl font-bold tracking-tight">Add your mobile number</h1>
        <p className="mt-1 text-sm text-[var(--text-muted)]">
          Your number is shared only with a trade counterparty after a meetup is confirmed.
        </p>
        <div className="mt-6">
          <PhoneForm />
        </div>
      </div>
    </div>
  );
}

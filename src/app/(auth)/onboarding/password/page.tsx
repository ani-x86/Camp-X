import { requireSessionUser } from "@/lib/auth";
import { PasswordForm } from "./password-form";

export default async function OnboardingPasswordPage(): Promise<React.JSX.Element> {
  await requireSessionUser();

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[var(--bg-canvas)] px-4 py-10 text-[var(--text-primary)]">
      <div className="w-full max-w-md rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 shadow-sm">
        <p className="font-mono text-xs font-medium uppercase tracking-wider text-[var(--accent-primary)]">
          Step 1 of 2
        </p>
        <h1 className="mt-1 font-mono text-2xl font-bold tracking-tight">Set a new password</h1>
        <p className="mt-1 text-sm text-[var(--text-muted)]">
          Choose a password with at least 8 characters that does not contain your PRN.
        </p>
        <div className="mt-6">
          <PasswordForm />
        </div>
      </div>
    </div>
  );
}

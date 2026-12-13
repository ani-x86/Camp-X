import { ThemeToggle } from "@/components/theme-toggle";
import { COLLEGE_DISPLAY_NAME } from "@/lib/constants";
import { LoginForm } from "./login-form";

export default function LoginPage(): React.JSX.Element {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[var(--bg-canvas)] px-4 py-10 text-[var(--text-primary)]">
      <div className="mb-6 flex w-full max-w-md items-center justify-between">
        <div>
          <span className="inline-flex items-center gap-2 font-mono text-xl font-bold">
            <span className="inline-block h-3 w-3 rounded-sm bg-[var(--accent-primary)]" />
            CampX
          </span>
          <p className="text-xs text-[var(--text-muted)]">{COLLEGE_DISPLAY_NAME}</p>
        </div>
        <ThemeToggle />
      </div>

      <div className="w-full max-w-md rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 shadow-sm">
        <h1 className="font-mono text-2xl font-bold tracking-tight">Student Login</h1>
        <p className="mt-1 text-sm text-[var(--text-muted)]">
          Sign in with your 9-digit PRN and institute-issued password.
        </p>
        <div className="mt-6">
          <LoginForm />
        </div>
      </div>
    </div>
  );
}

"use client";

import { useActionState } from "react";
import { changeOnboardingPasswordAction } from "@/app/(auth)/actions";

export function PasswordForm(): React.JSX.Element {
  const [state, formAction, isPending] = useActionState(changeOnboardingPasswordAction, null);

  return (
    <form action={formAction} className="space-y-4">
      {state && !state.ok ? (
        <div
          role="alert"
          aria-live="polite"
          className="rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-2 text-sm text-red-600 dark:text-red-400"
        >
          {state.error.message}
        </div>
      ) : null}

      <div className="space-y-1.5">
        <label htmlFor="currentPassword" className="block text-sm font-medium">
          Current password
        </label>
        <input
          id="currentPassword"
          name="currentPassword"
          type="password"
          autoComplete="current-password"
          required
          className="min-h-11 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-sm outline-none focus:border-[var(--accent-primary)]"
        />
      </div>

      <div className="space-y-1.5">
        <label htmlFor="newPassword" className="block text-sm font-medium">
          New password
        </label>
        <input
          id="newPassword"
          name="newPassword"
          type="password"
          autoComplete="new-password"
          minLength={8}
          required
          className="min-h-11 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-sm outline-none focus:border-[var(--accent-primary)]"
        />
      </div>

      <button
        type="submit"
        disabled={isPending}
        className="min-h-11 w-full rounded-lg bg-[var(--accent-primary)] px-4 py-2 text-sm font-medium text-white transition-opacity hover:opacity-95 disabled:opacity-60"
      >
        {isPending ? "Saving..." : "Update password"}
      </button>
    </form>
  );
}

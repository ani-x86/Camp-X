"use client";

import { useActionState } from "react";
import { loginAction } from "@/app/(auth)/actions";

export function LoginForm(): React.JSX.Element {
  const [state, formAction, isPending] = useActionState(loginAction, null);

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
        <label htmlFor="prn" className="block text-sm font-medium">
          PRN (9 digits)
        </label>
        <input
          id="prn"
          name="prn"
          type="text"
          inputMode="numeric"
          autoComplete="username"
          required
          maxLength={9}
          placeholder="241107001"
          className="min-h-11 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-sm outline-none focus:border-[var(--accent-primary)]"
        />
      </div>

      <div className="space-y-1.5">
        <label htmlFor="password" className="block text-sm font-medium">
          Password
        </label>
        <input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
          className="min-h-11 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-sm outline-none focus:border-[var(--accent-primary)]"
        />
      </div>

      <button
        type="submit"
        disabled={isPending}
        className="min-h-11 w-full rounded-lg bg-[var(--accent-primary)] px-4 py-2 text-sm font-medium text-white transition-opacity hover:opacity-95 disabled:opacity-60"
      >
        {isPending ? "Signing in..." : "Sign in"}
      </button>
    </form>
  );
}

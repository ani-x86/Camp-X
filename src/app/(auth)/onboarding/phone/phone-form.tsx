"use client";

import { useActionState } from "react";
import { setOnboardingPhoneAction } from "@/app/(auth)/actions";

export function PhoneForm(): React.JSX.Element {
  const [state, formAction, isPending] = useActionState(setOnboardingPhoneAction, null);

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
        <label htmlFor="phone" className="block text-sm font-medium">
          Mobile number (India)
        </label>
        <input
          id="phone"
          name="phone"
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          required
          placeholder="9876543210"
          className="min-h-11 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-sm outline-none focus:border-[var(--accent-primary)]"
        />
      </div>

      <button
        type="submit"
        disabled={isPending}
        className="min-h-11 w-full rounded-lg bg-[var(--accent-primary)] px-4 py-2 text-sm font-medium text-white transition-opacity hover:opacity-95 disabled:opacity-60"
      >
        {isPending ? "Saving..." : "Continue to CampX"}
      </button>
    </form>
  );
}

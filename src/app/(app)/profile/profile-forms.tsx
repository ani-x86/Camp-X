"use client";

import { useActionState } from "react";
import { updateProfilePasswordAction, updateProfilePhoneAction } from "./actions";

export function ProfileForms({ currentPhone }: { currentPhone: string | null }): React.JSX.Element {
  const [phoneState, phoneAction, phonePending] = useActionState(updateProfilePhoneAction, null);
  const [passState, passAction, passPending] = useActionState(updateProfilePasswordAction, null);

  return (
    <div className="grid gap-6 md:grid-cols-2">
      <form
        action={phoneAction}
        className="space-y-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5"
      >
        <h2 className="font-mono text-lg font-semibold">Mobile number</h2>
        {phoneState && !phoneState.ok ? (
          <p role="alert" aria-live="polite" className="text-sm text-red-600 dark:text-red-400">
            {phoneState.error.message}
          </p>
        ) : null}
        {phoneState && phoneState.ok ? (
          <p role="status" className="text-sm text-emerald-600 dark:text-emerald-400">
            Phone updated to {phoneState.data.phone}.
          </p>
        ) : null}
        <div className="space-y-1.5">
          <label htmlFor="profile-phone" className="block text-sm font-medium">
            Phone
          </label>
          <input
            id="profile-phone"
            name="phone"
            type="tel"
            defaultValue={currentPhone ?? ""}
            required
            className="min-h-11 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-sm outline-none focus:border-[var(--accent-primary)]"
          />
        </div>
        <button
          type="submit"
          disabled={phonePending}
          className="min-h-11 rounded-lg bg-[var(--accent-primary)] px-4 py-2 text-sm font-medium text-white disabled:opacity-60"
        >
          {phonePending ? "Saving..." : "Update phone"}
        </button>
      </form>

      <form
        action={passAction}
        className="space-y-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5"
      >
        <h2 className="font-mono text-lg font-semibold">Change password</h2>
        {passState && !passState.ok ? (
          <p role="alert" aria-live="polite" className="text-sm text-red-600 dark:text-red-400">
            {passState.error.message}
          </p>
        ) : null}
        {passState && passState.ok ? (
          <p role="status" className="text-sm text-emerald-600 dark:text-emerald-400">
            Password updated. Other sessions have been signed out.
          </p>
        ) : null}
        <div className="space-y-1.5">
          <label htmlFor="profile-current-password" className="block text-sm font-medium">
            Current password
          </label>
          <input
            id="profile-current-password"
            name="currentPassword"
            type="password"
            required
            className="min-h-11 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-sm outline-none focus:border-[var(--accent-primary)]"
          />
        </div>
        <div className="space-y-1.5">
          <label htmlFor="profile-new-password" className="block text-sm font-medium">
            New password
          </label>
          <input
            id="profile-new-password"
            name="newPassword"
            type="password"
            minLength={8}
            required
            className="min-h-11 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-sm outline-none focus:border-[var(--accent-primary)]"
          />
        </div>
        <button
          type="submit"
          disabled={passPending}
          className="min-h-11 rounded-lg bg-[var(--accent-primary)] px-4 py-2 text-sm font-medium text-white disabled:opacity-60"
        >
          {passPending ? "Updating..." : "Change password"}
        </button>
      </form>
    </div>
  );
}

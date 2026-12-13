"use client";

export default function GlobalError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}): React.JSX.Element {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-[var(--bg-canvas)] p-6 text-center text-[var(--text-primary)]">
      <h1 className="font-mono text-2xl font-bold">Something went wrong</h1>
      <p className="max-w-md text-sm text-[var(--text-muted)]">
        An unexpected error occurred. Please try again.
      </p>
      <button
        type="button"
        onClick={reset}
        className="min-h-11 rounded-lg bg-[var(--accent-primary)] px-5 py-2 text-sm font-medium text-white"
      >
        Try again
      </button>
    </div>
  );
}

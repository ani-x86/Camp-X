import Link from "next/link";

export default function NotFoundPage(): React.JSX.Element {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-[var(--bg-canvas)] p-6 text-center text-[var(--text-primary)]">
      <h1 className="font-mono text-2xl font-bold">Page not found</h1>
      <p className="max-w-md text-sm text-[var(--text-muted)]">
        The page you requested does not exist on CampX.
      </p>
      <Link
        href="/dashboard"
        className="inline-flex min-h-11 items-center rounded-lg bg-[var(--accent-primary)] px-5 py-2 text-sm font-medium text-white"
      >
        Back to Dashboard
      </Link>
    </div>
  );
}

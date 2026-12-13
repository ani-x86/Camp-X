"use client";

import { Moon, Sun } from "lucide-react";
import { useEffect, useState } from "react";

export function ThemeToggle(): React.JSX.Element {
  const [isDark, setIsDark] = useState(false);

  useEffect(() => {
    const stored =
      typeof window.localStorage?.getItem === "function"
        ? window.localStorage.getItem("campx-theme")
        : null;
    const prefersDark =
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-color-scheme: dark)").matches;
    const nextDark = stored ? stored === "dark" : prefersDark;
    setIsDark(nextDark);
    document.documentElement.classList.toggle("dark", nextDark);
  }, []);

  function handleToggle(): void {
    const nextDark = !isDark;
    setIsDark(nextDark);
    document.documentElement.classList.toggle("dark", nextDark);
    if (typeof window.localStorage?.setItem === "function") {
      window.localStorage.setItem("campx-theme", nextDark ? "dark" : "light");
    }
  }

  return (
    <button
      type="button"
      onClick={handleToggle}
      aria-label={isDark ? "Switch to light theme" : "Switch to dark theme"}
      className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-sm font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-elevated)]"
    >
      {isDark ? <Sun className="h-4 w-4" strokeWidth={1.75} /> : <Moon className="h-4 w-4" strokeWidth={1.75} />}
      <span className="ml-2 hidden md:inline">{isDark ? "Light" : "Dark"}</span>
    </button>
  );
}

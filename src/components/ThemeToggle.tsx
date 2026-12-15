import { Moon, Sun } from "lucide-react";
import { useTheme } from "@/lib/theme";

export function ThemeToggle() {
  const { theme, toggleTheme } = useTheme();
  const isDark = theme === "dark";

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={isDark ? "Passer en fond blanc" : "Passer en fond noir"}
      aria-pressed={isDark}
      className="fixed bottom-4 left-4 z-40 inline-flex items-center gap-2 rounded-full border bg-card/95 px-3.5 py-2 text-xs font-medium text-foreground shadow-md backdrop-blur transition hover:-translate-y-0.5 hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      {isDark ? <Sun className="size-4 text-amber-400" /> : <Moon className="size-4 text-primary" />}
      <span>{isDark ? "Fond blanc" : "Fond noir"}</span>
    </button>
  );
}

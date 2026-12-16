import { AlertCircle, BellRing, CheckCircle2, Circle, Clock } from "lucide-react";
import { useStudyProgress, type StudyStatus } from "@/lib/progress";

const STATUS_STYLES: Record<StudyStatus, { label: string; className: string; icon: typeof Circle }> = {
  none: {
    label: "Suivi",
    className:
      "border-border bg-secondary/60 text-muted-foreground hover:bg-secondary dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800",
    icon: Circle,
  },
  exam: {
    label: "Alerte évaluation",
    className:
      "border-fuchsia-500/50 bg-fuchsia-500/15 text-fuchsia-800 hover:bg-fuchsia-500/25 dark:border-fuchsia-400/50 dark:bg-fuchsia-500/25 dark:text-fuchsia-100",
    icon: BellRing,
  },
  todo: {
    label: "À revoir",
    className:
      "border-red-500/40 bg-red-500/10 text-red-700 hover:bg-red-500/20 dark:border-red-400/50 dark:bg-red-500/25 dark:text-red-100",
    icon: AlertCircle,
  },
  learning: {
    label: "En cours",
    className:
      "border-amber-500/45 bg-amber-500/15 text-amber-800 hover:bg-amber-500/25 dark:border-amber-400/50 dark:bg-amber-500/25 dark:text-amber-100",
    icon: Clock,
  },
  mastered: {
    label: "Maîtrisé",
    className:
      "border-emerald-500/45 bg-emerald-500/15 text-emerald-800 hover:bg-emerald-500/25 dark:border-emerald-400/50 dark:bg-emerald-500/25 dark:text-emerald-100",
    icon: CheckCircle2,
  },
};

export function ProgressBadge({ itemKey, compact = false }: { itemKey: string; compact?: boolean }) {
  const { getStatus, cycleStatus } = useStudyProgress();
  const status = getStatus(itemKey);
  const config = STATUS_STYLES[status];
  const Icon = config.icon;

  return (
    <button
      type="button"
      onClick={(event) => {
        event.preventDefault();
        event.stopPropagation();
        cycleStatus(itemKey);
      }}
      title="Cliquer pour changer le statut (Alerte évaluation → À revoir → En cours → Maîtrisé)"
      aria-label={`Suivi personnel : ${config.label}`}
      className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border font-medium transition active:scale-95 ${
        compact ? "min-h-8 px-2.5 py-1 text-xs sm:min-h-0 sm:px-2 sm:py-0.5" : "min-h-9 px-3 py-1.5 text-xs sm:min-h-0 sm:px-2.5 sm:py-1"
      } ${config.className}`}
    >
      <Icon className="size-3.5 shrink-0" />
      <span className="whitespace-nowrap">{config.label}</span>
    </button>
  );
}

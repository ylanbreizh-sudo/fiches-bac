import { AlertCircle, CheckCircle2, Circle, Clock } from "lucide-react";
import { useStudyProgress, type StudyStatus } from "@/lib/progress";

const STATUS_STYLES: Record<StudyStatus, { label: string; className: string; icon: typeof Circle }> = {
  none: {
    label: "Suivi",
    className: "border-border bg-secondary/60 text-muted-foreground hover:bg-secondary",
    icon: Circle,
  },
  todo: {
    label: "À revoir",
    className: "border-red-500/35 bg-red-500/10 text-red-700 hover:bg-red-500/20 dark:text-red-300",
    icon: AlertCircle,
  },
  learning: {
    label: "En cours",
    className: "border-amber-500/40 bg-amber-500/15 text-amber-800 hover:bg-amber-500/25 dark:text-amber-300",
    icon: Clock,
  },
  mastered: {
    label: "Maîtrisé",
    className: "border-emerald-500/40 bg-emerald-500/15 text-emerald-800 hover:bg-emerald-500/25 dark:text-emerald-300",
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
      title="Cliquer pour changer ton suivi personnel (À revoir → En cours → Maîtrisé)"
      aria-label={`Suivi personnel : ${config.label}`}
      className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border font-medium transition ${
        compact ? "px-2 py-0.5 text-xs" : "px-2.5 py-1 text-xs"
      } ${config.className}`}
    >
      <Icon className="size-3.5" />
      <span>{config.label}</span>
    </button>
  );
}

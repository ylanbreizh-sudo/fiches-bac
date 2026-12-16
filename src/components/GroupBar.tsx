import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Plus, Users, X } from "lucide-react";
import { toast } from "sonner";
import type { GroupItem } from "@/lib/class-schema";
import { createSubjectGroupFn, deleteSubjectGroupFn } from "@/lib/class.functions";
import { CLASS_META_QUERY_KEY } from "@/lib/use-class-meta";
import { useClassAccess } from "@/lib/class-access";
import { ClassPasswordDialog } from "@/components/ClassPasswordDialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export function GroupBar({
  subjectId,
  groups,
  selectedGroup,
  onSelectGroup,
  isAdmin,
}: {
  subjectId: string;
  groups: GroupItem[];
  selectedGroup: string;
  onSelectGroup: (groupId: string) => void;
  isAdmin: boolean;
}) {
  const qc = useQueryClient();
  const { uploadToken, hasUploadAccess, clearToken } = useClassAccess();
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [askPassword, setAskPassword] = useState(false);

  const canCreate = isAdmin || hasUploadAccess;

  async function submitCreate(event: React.FormEvent, overrideToken?: string) {
    event.preventDefault();
    const trimmed = name.trim();
    if (!trimmed || busy) return;
    setBusy(true);
    try {
      const result = await createSubjectGroupFn({
        data: {
          subjectId,
          name: trimmed,
          uploadToken: overrideToken ?? uploadToken ?? undefined,
        },
      });
      qc.setQueryData(CLASS_META_QUERY_KEY, result.meta);
      setName("");
      setCreating(false);
      toast.success(`Groupe « ${result.group.name} » créé`);
    } catch (err) {
      const message = err instanceof Error ? err.message : "Création impossible";
      if (message.includes("MOT_DE_PASSE_REQUIS")) {
        clearToken("upload");
        setAskPassword(true);
      } else {
        toast.error(message);
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete(group: GroupItem) {
    if (!confirm(`Supprimer le groupe « ${group.name} » ? Les chapitres et fiches seront conservés sans groupe.`)) {
      return;
    }
    try {
      const updated = await deleteSubjectGroupFn({
        data: { subjectId, groupId: group.id },
      });
      qc.setQueryData(CLASS_META_QUERY_KEY, updated);
      if (selectedGroup === group.id) onSelectGroup("all");
      toast.success("Groupe supprimé");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Suppression impossible");
    }
  }

  return (
    <div className="mb-6 space-y-3 rounded-lg border bg-card/85 p-3.5 text-card-foreground dark:bg-zinc-950 dark:text-white">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-sm font-medium text-foreground dark:text-white">
          <Users className="size-4 text-primary" />
          <span>Groupes (optionnel)</span>
        </div>

        {!creating && (
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="w-full sm:w-auto"
            onClick={() => {
              if (canCreate) setCreating(true);
              else setAskPassword(true);
            }}
          >
            <Plus className="size-4" /> Créer un groupe
          </Button>
        )}
      </div>

      {creating && (
        <form onSubmit={(e) => void submitCreate(e)} className="flex flex-col gap-2 sm:flex-row">
          <Input
            placeholder="Nom du groupe (ex : Groupe Maths 1, Spé A…)"
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={60}
            autoFocus
            required
          />
          <div className="flex gap-2">
            <Button type="submit" size="sm" disabled={busy || !name.trim()} className="flex-1 sm:flex-none">
              {busy ? "Création…" : "Créer"}
            </Button>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => {
                setCreating(false);
                setName("");
              }}
            >
              Annuler
            </Button>
          </div>
        </form>
      )}

      {groups.length > 0 ? (
        <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Filtrer par groupe">
          <button
            type="button"
            onClick={() => onSelectGroup("all")}
            aria-pressed={selectedGroup === "all"}
            className={`rounded-full border px-3 py-1 text-xs font-medium transition ${
              selectedGroup === "all"
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border bg-background text-muted-foreground hover:bg-secondary hover:text-foreground"
            }`}
          >
            Tous
          </button>
          <button
            type="button"
            onClick={() => onSelectGroup("none")}
            aria-pressed={selectedGroup === "none"}
            className={`rounded-full border px-3 py-1 text-xs font-medium transition ${
              selectedGroup === "none"
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border bg-background text-muted-foreground hover:bg-secondary hover:text-foreground"
            }`}
          >
            Sans groupe
          </button>
          {groups.map((group) => {
            const active = selectedGroup === group.id;
            return (
              <span
                key={group.id}
                className={`inline-flex items-center rounded-full border text-xs font-medium transition ${
                  active
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border bg-background text-foreground hover:bg-secondary"
                }`}
              >
                <button
                  type="button"
                  onClick={() => onSelectGroup(group.id)}
                  aria-pressed={active}
                  className="px-3 py-1"
                >
                  {group.name}
                </button>
                {isAdmin && (
                  <button
                    type="button"
                    aria-label={`Supprimer le groupe ${group.name}`}
                    onClick={() => void handleDelete(group)}
                    className={`mr-1 rounded-full p-0.5 transition ${
                      active ? "hover:bg-primary-foreground/20" : "text-muted-foreground hover:text-destructive"
                    }`}
                  >
                    <X className="size-3" />
                  </button>
                )}
              </span>
            );
          })}
        </div>
      ) : (
        <p className="text-xs text-muted-foreground">
          Aucun groupe créé pour cette matière. Clique sur « Créer un groupe » si tu veux classer les chapitres ou fiches par groupe (ex : Groupe Maths 1).
        </p>
      )}

      <ClassPasswordDialog
        open={askPassword}
        scope="upload"
        onOpenChange={setAskPassword}
        onUnlocked={() => {
          setCreating(true);
        }}
      />
    </div>
  );
}

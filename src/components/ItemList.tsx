import { Link } from "@tanstack/react-router";
import { useState, type ReactNode } from "react";
import { Pencil, Trash2, Plus, Check, X, ArrowUp, ArrowDown, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ProgressBadge } from "@/components/ProgressBadge";

export type ListItem = {
  id: string;
  name: string;
  to: string;
  params: Record<string, string>;
  meta?: string | undefined;
  badge?: string | undefined;
  progressKey?: string | undefined;
  highlight?: "exam" | "todo" | "learning" | undefined;
  extraActions?: ReactNode | undefined;
};

const HIGHLIGHT_CARD_CLASS: Record<"exam" | "todo" | "learning", string> = {
  exam: "border-fuchsia-500/60 ring-1 ring-fuchsia-500/25 dark:border-fuchsia-400/60",
  todo: "border-red-500/55 ring-1 ring-red-500/20 dark:border-red-400/55",
  learning: "border-amber-500/55 ring-1 ring-amber-500/20 dark:border-amber-400/55",
};

export function ItemList({
  items,
  isAdmin,
  addLabel,
  onAdd,
  onRename,
  onDelete,
  empty,
  onMove,
  moving = false,
  extraAddField,
  hideAddForm = false,
}: {
  items: ListItem[];
  isAdmin: boolean;
  addLabel: string;
  empty: string;
  onAdd: (name: string) => Promise<void>;
  onRename: (id: string, name: string) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
  onMove?: ((id: string, direction: -1 | 1) => Promise<void>) | undefined;
  moving?: boolean;
  extraAddField?: ReactNode | undefined;
  hideAddForm?: boolean;
}) {
  const [newName, setNewName] = useState("");
  const [editing, setEditing] = useState<string | null>(null);
  const [editName, setEditName] = useState("");

  return (
    <div className="space-y-3">
      {items.length === 0 && empty && <p className="text-muted-foreground">{empty}</p>}
      <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {items.map((it, index) => (
          <li
            key={it.id}
            className={`group flex flex-col gap-3 rounded-lg border bg-card p-3.5 text-card-foreground shadow-sm transition hover:-translate-y-0.5 hover:shadow-md dark:bg-zinc-950 dark:text-white sm:p-4 ${
              it.highlight ? HIGHLIGHT_CARD_CLASS[it.highlight] : ""
            }`}
          >
            {editing === it.id ? (
              <form
                className="flex flex-1 gap-2"
                onSubmit={async (e) => {
                  e.preventDefault();
                  await onRename(it.id, editName);
                  setEditing(null);
                }}
              >
                <Input value={editName} onChange={(e) => setEditName(e.target.value)} autoFocus />
                <Button size="icon" type="submit" aria-label="Valider">
                  <Check />
                </Button>
                <Button size="icon" variant="ghost" type="button" onClick={() => setEditing(null)} aria-label="Annuler">
                  <X />
                </Button>
              </form>
            ) : (
              <>
                <Link to={it.to} params={it.params} className="min-w-0 flex-1 break-words">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-display text-base font-medium leading-snug sm:text-lg">{it.name}</span>
                    {it.badge && (
                      <span className="inline-flex items-center gap-1 rounded-full border bg-secondary px-2 py-0.5 text-xs font-medium text-secondary-foreground">
                        <Users className="size-3" />
                        {it.badge}
                      </span>
                    )}
                  </div>
                  {it.meta && <div className="mt-0.5 text-xs text-muted-foreground sm:text-sm">{it.meta}</div>}
                </Link>

                {(it.progressKey || isAdmin) && (
                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/60 pt-2.5">
                    <div>{it.progressKey && <ProgressBadge itemKey={it.progressKey} compact />}</div>
                    {isAdmin && (
                      <div className="flex flex-wrap items-center gap-1">
                        {it.extraActions}
                        {onMove && (
                          <div className="flex shrink-0">
                            <Button
                              size="icon"
                              variant="ghost"
                              disabled={moving || index === 0}
                              title="Monter le chapitre"
                              aria-label={`Monter ${it.name}`}
                              onClick={() => onMove(it.id, -1)}
                            >
                              <ArrowUp />
                            </Button>
                            <Button
                              size="icon"
                              variant="ghost"
                              disabled={moving || index === items.length - 1}
                              title="Descendre le chapitre"
                              aria-label={`Descendre ${it.name}`}
                              onClick={() => onMove(it.id, 1)}
                            >
                              <ArrowDown />
                            </Button>
                          </div>
                        )}
                        <Button
                          size="icon"
                          variant="ghost"
                          aria-label="Renommer"
                          onClick={() => {
                            setEditing(it.id);
                            setEditName(it.name);
                          }}
                        >
                          <Pencil />
                        </Button>
                        <Button
                          size="icon"
                          variant="ghost"
                          aria-label="Supprimer"
                          onClick={() => {
                            if (confirm(`Supprimer « ${it.name} » et tout son contenu ?`)) onDelete(it.id);
                          }}
                        >
                          <Trash2 className="text-destructive" />
                        </Button>
                      </div>
                    )}
                  </div>
                )}
              </>
            )}
          </li>
        ))}
      </ul>
      {isAdmin && !hideAddForm && (
        <form
          className="flex flex-col gap-2 pt-2 sm:flex-row"
          onSubmit={async (e) => {
            e.preventDefault();
            if (!newName.trim()) return;
            await onAdd(newName.trim());
            setNewName("");
          }}
        >
          <Input placeholder={addLabel} value={newName} onChange={(e) => setNewName(e.target.value)} className="flex-1" />
          {extraAddField}
          <Button type="submit" className="w-full sm:w-auto">
            <Plus /> Ajouter
          </Button>
        </form>
      )}
    </div>
  );
}

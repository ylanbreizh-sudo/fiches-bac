import { Link } from "@tanstack/react-router";
import { useState } from "react";
import { Pencil, Trash2, Plus, Check, X, ArrowUp, ArrowDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

type Item = { id: string; name: string; to: string; params: Record<string, string>; meta?: string };

export function ItemList({
  items, isAdmin, addLabel, onAdd, onRename, onDelete, empty, onMove, moving = false,
}: {
  items: Item[]; isAdmin: boolean; addLabel: string; empty: string;
  onAdd: (name: string) => Promise<void>;
  onRename: (id: string, name: string) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
  onMove?: (id: string, direction: -1 | 1) => Promise<void>;
  moving?: boolean;
}) {
  const [newName, setNewName] = useState("");
  const [editing, setEditing] = useState<string | null>(null);
  const [editName, setEditName] = useState("");

  return (
    <div className="space-y-3">
      {items.length === 0 && <p className="text-muted-foreground">{empty}</p>}
      <ul className="grid gap-3 sm:grid-cols-2">
        {items.map((it, index) => (
          <li key={it.id} className="group flex flex-wrap items-center gap-2 rounded-lg border bg-card p-4 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md">
            {editing === it.id ? (
              <form className="flex flex-1 gap-2" onSubmit={async (e) => { e.preventDefault(); await onRename(it.id, editName); setEditing(null); }}>
                <Input value={editName} onChange={(e) => setEditName(e.target.value)} autoFocus />
                <Button size="icon" type="submit" aria-label="Valider"><Check /></Button>
                <Button size="icon" variant="ghost" type="button" onClick={() => setEditing(null)} aria-label="Annuler"><X /></Button>
              </form>
            ) : (
              <>
                <Link to={it.to} params={it.params} className="min-w-0 flex-1 break-words">
                  <div className="font-display text-lg font-medium">{it.name}</div>
                  {it.meta && <div className="text-sm text-muted-foreground">{it.meta}</div>}
                </Link>
                {isAdmin && (
                  <>
                    {onMove && <div className="flex shrink-0">
                      <Button size="icon" variant="ghost" disabled={moving || index === 0} title="Monter le chapitre" aria-label={`Monter ${it.name}`} onClick={() => onMove(it.id, -1)}><ArrowUp /></Button>
                      <Button size="icon" variant="ghost" disabled={moving || index === items.length - 1} title="Descendre le chapitre" aria-label={`Descendre ${it.name}`} onClick={() => onMove(it.id, 1)}><ArrowDown /></Button>
                    </div>}
                    <Button size="icon" variant="ghost" aria-label="Renommer" onClick={() => { setEditing(it.id); setEditName(it.name); }}><Pencil /></Button>
                    <Button size="icon" variant="ghost" aria-label="Supprimer" onClick={() => { if (confirm(`Supprimer « ${it.name} » et tout son contenu ?`)) onDelete(it.id); }}><Trash2 className="text-destructive" /></Button>
                  </>
                )}
              </>
            )}
          </li>
        ))}
      </ul>
      {isAdmin && (
        <form className="flex gap-2 pt-2" onSubmit={async (e) => { e.preventDefault(); if (!newName.trim()) return; await onAdd(newName.trim()); setNewName(""); }}>
          <Input placeholder={addLabel} value={newName} onChange={(e) => setNewName(e.target.value)} />
          <Button type="submit"><Plus /> Ajouter</Button>
        </form>
      )}
    </div>
  );
}

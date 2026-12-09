import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { FileText, RefreshCw, Trash2, Upload, ExternalLink } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Shell, SITE_NAME } from "@/components/Shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/lib/auth";

export const Route = createFileRoute("/chapitre/$chapterId")({
  head: () => ({
    meta: [
      { title: `Fiches du chapitre — ${SITE_NAME}` },
      { name: "description", content: "Les fiches de révision de ce chapitre." },
      { property: "og:title", content: `Fiches du chapitre — ${SITE_NAME}` },
      { property: "og:description", content: "Les fiches de révision de ce chapitre." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ChapterPage,
});

const BUCKET = "fiches";
const pathFor = (chapterId: string, file: File) =>
  `${chapterId}/${crypto.randomUUID()}-${file.name.replace(/[^\w.-]/g, "_")}`;

function ChapterPage() {
  const { chapterId } = Route.useParams();
  const { isAdmin } = useAuth();
  const qc = useQueryClient();
  const [title, setTitle] = useState("");
  const [busy, setBusy] = useState(false);
  const addInput = useRef<HTMLInputElement>(null);
  const replaceInput = useRef<HTMLInputElement>(null);
  const [replacing, setReplacing] = useState<{ id: string; file_path: string } | null>(null);

  const { data } = useQuery({
    queryKey: ["chapter", chapterId],
    queryFn: async () => {
      const { data, error } = await supabase.from("chapters")
        .select("id,name,subject_id,subjects(name),sheets(id,title,file_path,file_type,created_at)")
        .eq("id", chapterId).single();
      if (error) throw error;
      const sheets = await Promise.all(
        [...data.sheets].sort((a, b) => a.created_at.localeCompare(b.created_at)).map(async (s) => {
          const { data: u } = await supabase.storage.from(BUCKET).createSignedUrl(s.file_path, 3600);
          return { ...s, url: u?.signedUrl ?? "" };
        }),
      );
      return { ...data, sheets };
    },
  });
  const refresh = () => qc.invalidateQueries({ queryKey: ["chapter", chapterId] });

  async function addSheet(file: File) {
    setBusy(true);
    const path = pathFor(chapterId, file);
    const up = await supabase.storage.from(BUCKET).upload(path, file, { contentType: file.type });
    if (up.error) { toast.error("Envoi impossible"); setBusy(false); return; }
    const { error } = await supabase.from("sheets").insert({
      chapter_id: chapterId, title: title.trim() || file.name.replace(/\.[^.]+$/, ""), file_path: path, file_type: file.type,
    });
    if (error) toast.error("Enregistrement impossible"); else toast.success("Fiche ajoutée");
    setTitle(""); setBusy(false); refresh();
  }

  async function replaceSheet(file: File) {
    if (!replacing) return;
    setBusy(true);
    const path = pathFor(chapterId, file);
    const up = await supabase.storage.from(BUCKET).upload(path, file, { contentType: file.type });
    if (up.error) { toast.error("Envoi impossible"); setBusy(false); return; }
    const { error } = await supabase.from("sheets").update({ file_path: path, file_type: file.type }).eq("id", replacing.id);
    if (!error) await supabase.storage.from(BUCKET).remove([replacing.file_path]);
    toast[error ? "error" : "success"](error ? "Remplacement impossible" : "Fiche remplacée");
    setReplacing(null); setBusy(false); refresh();
  }

  async function deleteSheet(id: string, path: string) {
    if (!confirm("Supprimer cette fiche ?")) return;
    const { error } = await supabase.from("sheets").delete().eq("id", id);
    if (!error) await supabase.storage.from(BUCKET).remove([path]);
    refresh();
  }

  async function renameSheet(id: string, current: string) {
    const t = prompt("Nouveau titre", current);
    if (!t?.trim()) return;
    await supabase.from("sheets").update({ title: t.trim() }).eq("id", id);
    refresh();
  }

  const subjectName = (data?.subjects as { name: string } | null)?.name;

  return (
    <Shell>
      {data && (
        <Link to="/matiere/$subjectId" params={{ subjectId: data.subject_id }} className="text-sm text-muted-foreground hover:text-foreground">
          ← {subjectName}
        </Link>
      )}
      <h1 className="mb-8 mt-2 text-4xl font-semibold">{data?.name ?? "…"}</h1>

      {data?.sheets.length === 0 && <p className="text-muted-foreground">Aucune fiche pour ce chapitre.</p>}
      <div className="space-y-6">
        {data?.sheets.map((s) => (
          <article key={s.id} className="overflow-hidden rounded-lg border bg-card shadow-sm">
            <div className="flex items-center gap-2 border-b px-4 py-3">
              <FileText className="size-5 text-primary" />
              <h2 className="flex-1 text-lg font-medium">{s.title}</h2>
              <Button asChild size="sm" variant="ghost"><a href={s.url} target="_blank" rel="noreferrer"><ExternalLink /> Ouvrir</a></Button>
              {isAdmin && (
                <>
                  <Button size="sm" variant="ghost" onClick={() => renameSheet(s.id, s.title)}>Renommer</Button>
                  <Button size="sm" variant="ghost" disabled={busy} onClick={() => { setReplacing(s); replaceInput.current?.click(); }}><RefreshCw /> Changer</Button>
                  <Button size="icon" variant="ghost" aria-label="Supprimer" onClick={() => deleteSheet(s.id, s.file_path)}><Trash2 className="text-destructive" /></Button>
                </>
              )}
            </div>
            {s.file_type?.startsWith("image/") ? (
              <img src={s.url} alt={s.title} className="w-full" />
            ) : s.file_type === "application/pdf" ? (
              <iframe src={s.url} title={s.title} className="h-[70vh] w-full" />
            ) : null}
          </article>
        ))}
      </div>

      {isAdmin && (
        <div className="mt-8 flex flex-col gap-2 rounded-lg border border-dashed bg-card p-4 sm:flex-row">
          <Input placeholder="Titre de la fiche (optionnel)" value={title} onChange={(e) => setTitle(e.target.value)} />
          <Button disabled={busy} onClick={() => addInput.current?.click()}><Upload /> {busy ? "Envoi…" : "Uploader une fiche"}</Button>
          <input ref={addInput} type="file" hidden accept="application/pdf,image/*,.doc,.docx,.ppt,.pptx"
            onChange={(e) => { const f = e.target.files?.[0]; if (f) addSheet(f); e.target.value = ""; }} />
        </div>
      )}
      <input ref={replaceInput} type="file" hidden accept="application/pdf,image/*,.doc,.docx,.ppt,.pptx"
        onChange={(e) => { const f = e.target.files?.[0]; if (f) replaceSheet(f); e.target.value = ""; }} />
    </Shell>
  );
}

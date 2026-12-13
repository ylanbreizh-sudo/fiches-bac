import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { FileText, RefreshCw, Trash2, Upload, Download } from "lucide-react";
import { PdfPages } from "@/components/PdfPages";
import { downloadName } from "@/lib/file-download";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Link } from "@tanstack/react-router";
import { Brain } from "lucide-react";

const BUCKET = "fiches";
const pathFor = (folder: string, file: File) =>
  `${folder}/${crypto.randomUUID()}-${file.name.replace(/[^\w.-]/g, "_")}`;

export function SheetList({ parentId, kind, isAdmin }: { parentId: string; kind: "chapter" | "subject"; isAdmin: boolean }) {
  const qc = useQueryClient();
  const table = kind === "subject" ? "subject_sheets" : "sheets";
  const queryKey = [table, parentId];
  const [title, setTitle] = useState("");
  const [busy, setBusy] = useState(false);
  const addInput = useRef<HTMLInputElement>(null);
  const replaceInput = useRef<HTMLInputElement>(null);
  const [replacing, setReplacing] = useState<{ id: string; file_path: string } | null>(null);
  const { data: sheets = [], isPending, isError } = useQuery({
    queryKey,
    queryFn: async () => {
      const columns = "id,title,file_path,file_type,created_at";
      const { data, error } = kind === "subject"
        ? await supabase.from("subject_sheets").select(columns).eq("subject_id", parentId).order("created_at")
        : await supabase.from("sheets").select(columns).eq("chapter_id", parentId).order("created_at");
      if (error) throw error;
      return Promise.all(data.map(async (sheet) => {
        const bucket = supabase.storage.from(BUCKET);
        const [view, file] = await Promise.all([
          bucket.createSignedUrl(sheet.file_path, 3600),
          bucket.createSignedUrl(sheet.file_path, 3600, { download: downloadName(sheet.title, sheet.file_path) }),
        ]);
        if (view.error) throw view.error;
        if (file.error) throw file.error;
        return { ...sheet, url: view.data.signedUrl, downloadUrl: file.data.signedUrl };
      }));
    },
    staleTime: 30 * 60 * 1000,
    refetchInterval: 30 * 60 * 1000,
  });
  const refresh = () => qc.invalidateQueries({ queryKey });

  async function addSheet(file: File) {
    setBusy(true);
    const path = pathFor(`${kind}/${parentId}`, file);
    const up = await supabase.storage.from(BUCKET).upload(path, file, { contentType: file.type });
    if (up.error) { toast.error("Envoi impossible"); setBusy(false); return; }
    const values = { title: title.trim() || file.name.replace(/\.[^.]+$/, ""), file_path: path, file_type: file.type };
    const { error } = kind === "subject"
      ? await supabase.from("subject_sheets").insert({ ...values, subject_id: parentId })
      : await supabase.from("sheets").insert({ ...values, chapter_id: parentId });
    if (error) await supabase.storage.from(BUCKET).remove([path]);
    if (error) toast.error("Enregistrement impossible"); else toast.success("Fiche ajoutée");
    setTitle(""); setBusy(false); refresh();
  }

  async function replaceSheet(file: File) {
    if (!replacing) return;
    setBusy(true);
    const path = pathFor(`${kind}/${parentId}`, file);
    const up = await supabase.storage.from(BUCKET).upload(path, file, { contentType: file.type });
    if (up.error) { toast.error("Envoi impossible"); setBusy(false); return; }
    const { error } = await supabase.from(table).update({ file_path: path, file_type: file.type }).eq("id", replacing.id);
    await supabase.storage.from(BUCKET).remove([error ? path : replacing.file_path]);
    toast[error ? "error" : "success"](error ? "Remplacement impossible" : "Fiche remplacée");
    setReplacing(null); setBusy(false); refresh();
  }

  async function deleteSheet(id: string, path: string) {
    if (!confirm("Supprimer cette fiche ?")) return;
    const { error } = await supabase.from(table).delete().eq("id", id);
    if (!error) await supabase.storage.from(BUCKET).remove([path]);
    if (error) toast.error("Suppression impossible");
    refresh();
  }

  async function renameSheet(id: string, current: string) {
    const t = prompt("Nouveau titre", current);
    if (!t?.trim()) return;
    const { error } = await supabase.from(table).update({ title: t.trim() }).eq("id", id);
    if (error) toast.error("Renommage impossible");
    refresh();
  }

  return (
    <>
      {isPending && <p className="text-muted-foreground">Chargement des fiches…</p>}
      {isError && <p role="alert" className="text-destructive">Impossible de charger les fiches.</p>}
      {!isPending && !isError && sheets.length === 0 && <p className="text-muted-foreground">Aucune fiche pour {kind === "subject" ? "cette matière" : "ce chapitre"}.</p>}
      <div className="space-y-6">
        {sheets.map((s) => (
          <article key={s.id} className="overflow-hidden rounded-lg border bg-card shadow-sm">
            <div className="flex flex-wrap items-center gap-2 border-b px-4 py-3">
              <FileText className="size-5 text-primary" />
              <h2 className="min-w-0 flex-1 break-words text-lg font-medium">{s.title}</h2>
              <Button asChild size="sm"><a href={s.downloadUrl}><Download /> Télécharger</a></Button>
              {(s.file_type === "application/pdf" || s.file_type?.startsWith("image/")) && <Button asChild size="sm" variant="outline"><Link to="/entrainement/$sheetId" params={{ sheetId: s.id }} search={{ kind, mode: "qcm" }}><Brain /> M’entraîner</Link></Button>}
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
              <PdfPages url={s.url} title={s.title} />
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
    </>
  );
}

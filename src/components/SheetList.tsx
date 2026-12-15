import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import {
  Brain,
  Download,
  Eye,
  EyeOff,
  FileText,
  Headphones,
  Image as ImageIcon,
  Lock,
  RefreshCw,
  Trash2,
  Unlock,
  Upload,
  Users,
} from "lucide-react";
import { Link } from "@tanstack/react-router";
import { PdfPages } from "@/components/PdfPages";
import { AudioPlayer } from "@/components/AudioPlayer";
import { ClassPasswordDialog } from "@/components/ClassPasswordDialog";
import { ProgressBadge } from "@/components/ProgressBadge";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { sheetProgressKey } from "@/lib/progress";
import { useClassAccess } from "@/lib/class-access";
import { CLASS_META_QUERY_KEY, useClassMeta } from "@/lib/use-class-meta";
import {
  assignSheetGroupFn,
  finalizeClassUploadFn,
  getProtectedDownloadUrlFn,
  prepareClassUploadFn,
} from "@/lib/class.functions";
import {
  FILE_INPUT_ACCEPT,
  isAllowedUploadFile,
  isAudioSheet,
  isImageSheet,
  isPdfSheet,
  normalizeUploadedFileType,
  type PasswordScope,
} from "@/lib/class-schema";

const BUCKET = "fiches";
const pathFor = (folder: string, file: File) =>
  `${folder}/${crypto.randomUUID()}-${file.name.replace(/[^\w.-]/g, "_")}`;

type SheetRow = {
  id: string;
  title: string;
  file_path: string;
  file_type: string | null;
  created_at: string;
};

export function SheetList({
  parentId,
  kind,
  isAdmin,
  subjectId,
  groupFilter = "all",
  defaultGroupId = "",
}: {
  parentId: string;
  kind: "chapter" | "subject";
  isAdmin: boolean;
  subjectId?: string | undefined;
  groupFilter?: string | undefined;
  defaultGroupId?: string | undefined;
}) {
  const qc = useQueryClient();
  const table = kind === "subject" ? "subject_sheets" : "sheets";
  const queryKey = [table, parentId];
  const resolvedSubjectId = subjectId ?? (kind === "subject" ? parentId : undefined);

  const { meta } = useClassMeta();
  const { uploadToken, downloadToken, hasUploadAccess, hasDownloadAccess, clearToken } = useClassAccess();

  const [title, setTitle] = useState("");
  const [uploadGroupId, setUploadGroupId] = useState(defaultGroupId);
  const [busy, setBusy] = useState(false);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [loadingPreviewId, setLoadingPreviewId] = useState<string | null>(null);
  const [loadedUrls, setLoadedUrls] = useState<Record<string, string>>({});
  const [replacing, setReplacing] = useState<{ id: string; file_path: string } | null>(null);

  const [passwordDialog, setPasswordDialog] = useState<{
    open: boolean;
    scope: PasswordScope;
    pendingDownloadSheet?: SheetRow;
  }>({ open: false, scope: "download" });

  const addInput = useRef<HTMLInputElement>(null);
  const replaceInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setUploadGroupId(defaultGroupId);
  }, [defaultGroupId]);

  const subjectGroups = resolvedSubjectId ? (meta.groupsBySubject[resolvedSubjectId] ?? []) : [];
  const groupNameById = new Map(subjectGroups.map((g) => [g.id, g.name]));

  const { data: sheets = [], isPending, isError } = useQuery<SheetRow[]>({
    queryKey,
    queryFn: async () => {
      const columns = "id,title,file_path,file_type,created_at";
      const { data, error } =
        kind === "subject"
          ? await supabase.from("subject_sheets").select(columns).eq("subject_id", parentId).order("created_at")
          : await supabase.from("sheets").select(columns).eq("chapter_id", parentId).order("created_at");
      if (error) throw error;
      return data;
    },
    staleTime: 5 * 60 * 1000,
  });

  const visibleSheets = sheets.filter((sheet) => {
    if (groupFilter === "all") return true;
    const assigned = meta.sheetGroups[sheet.id] ?? "";
    if (groupFilter === "none") return !assigned;
    return assigned === groupFilter;
  });

  const refresh = () => {
    qc.invalidateQueries({ queryKey });
    qc.invalidateQueries({ queryKey: CLASS_META_QUERY_KEY });
  };

  async function loadPreview(sheet: SheetRow) {
    if (loadedUrls[sheet.id]) return;
    setLoadingPreviewId(sheet.id);
    try {
      const { data, error } = await supabase.storage.from(BUCKET).createSignedUrl(sheet.file_path, 3600);
      if (error || !data?.signedUrl) {
        toast.error("Impossible de charger l’aperçu.");
        return;
      }
      setLoadedUrls((prev) => ({ ...prev, [sheet.id]: data.signedUrl }));
    } catch {
      toast.error("Impossible de charger l’aperçu.");
    } finally {
      setLoadingPreviewId(null);
    }
  }

  function hidePreview(sheetId: string) {
    setLoadedUrls((prev) => {
      const next = { ...prev };
      delete next[sheetId];
      return next;
    });
  }

  async function triggerDownload(sheet: SheetRow, overrideToken?: string) {
    setDownloadingId(sheet.id);
    try {
      const { url } = await getProtectedDownloadUrlFn({
        data: {
          sheetId: sheet.id,
          kind,
          downloadToken: overrideToken ?? downloadToken ?? undefined,
        },
      });
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.rel = "noopener noreferrer";
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
    } catch (err) {
      const message = err instanceof Error ? err.message : "Téléchargement impossible.";
      if (message.includes("MOT_DE_PASSE_REQUIS")) {
        if (!overrideToken && downloadToken) clearToken("download");
        setPasswordDialog({ open: true, scope: "download", pendingDownloadSheet: sheet });
      } else {
        toast.error(message);
      }
    } finally {
      setDownloadingId(null);
    }
  }

  async function addSheet(file: File) {
    if (!isAllowedUploadFile(file.name, file.type)) {
      toast.error("Format non pris en charge (PDF, image, MP3, Word ou PowerPoint).");
      return;
    }
    const contentType = normalizeUploadedFileType(file.name, file.type);
    const cleanTitle = title.trim() || file.name.replace(/\.[^.]+$/, "");
    setBusy(true);

    try {
      if (isAdmin) {
        const path = pathFor(`${kind}/${parentId}`, file);
        const up = await supabase.storage.from(BUCKET).upload(path, file, { contentType });
        if (up.error) {
          toast.error("Envoi impossible");
          return;
        }
        const values = { title: cleanTitle, file_path: path, file_type: contentType };
        if (uploadGroupId && resolvedSubjectId) {
          const insertRes =
            kind === "subject"
              ? await supabase.from("subject_sheets").insert({ ...values, subject_id: parentId }).select("id").single()
              : await supabase.from("sheets").insert({ ...values, chapter_id: parentId }).select("id").single();
          if (insertRes.error || !insertRes.data) {
            await supabase.storage.from(BUCKET).remove([path]);
            toast.error("Enregistrement impossible");
            return;
          }
          try {
            await assignSheetGroupFn({
              data: { subjectId: resolvedSubjectId, sheetId: insertRes.data.id, groupId: uploadGroupId },
            });
          } catch {
            // Keep uploaded sheet even if optional group metadata failed
          }
        } else {
          const { error } =
            kind === "subject"
              ? await supabase.from("subject_sheets").insert({ ...values, subject_id: parentId })
              : await supabase.from("sheets").insert({ ...values, chapter_id: parentId });
          if (error) {
            await supabase.storage.from(BUCKET).remove([path]);
            toast.error("Enregistrement impossible");
            return;
          }
        }
        toast.success("Fiche ajoutée");
        setTitle("");
        refresh();
        return;
      }

      // Class 1B password-protected upload flow
      const prepared = await prepareClassUploadFn({
        data: {
          kind,
          parentId,
          fileName: file.name,
          fileType: contentType,
          uploadToken: uploadToken ?? undefined,
        },
      });
      const up = await supabase.storage
        .from(BUCKET)
        .uploadToSignedUrl(prepared.path, prepared.storageToken, file, { contentType: prepared.contentType });
      if (up.error) {
        toast.error("Envoi du fichier impossible.");
        return;
      }
      await finalizeClassUploadFn({
        data: {
          kind,
          parentId,
          title: cleanTitle,
          path: prepared.path,
          contentType: prepared.contentType,
          groupId: uploadGroupId || null,
          uploadProof: prepared.uploadProof,
          uploadToken: uploadToken ?? undefined,
        },
      });
      toast.success("Fiche ajoutée pour la 1B !");
      setTitle("");
      refresh();
    } catch (err) {
      const message = err instanceof Error ? err.message : "Envoi impossible";
      if (message.includes("MOT_DE_PASSE_REQUIS")) {
        clearToken("upload");
        setPasswordDialog({ open: true, scope: "upload" });
      } else {
        toast.error(message);
      }
    } finally {
      setBusy(false);
    }
  }

  async function replaceSheet(file: File) {
    if (!replacing) return;
    if (!isAllowedUploadFile(file.name, file.type)) {
      toast.error("Format non pris en charge (PDF, image, MP3, Word ou PowerPoint).");
      return;
    }
    setBusy(true);
    const contentType = normalizeUploadedFileType(file.name, file.type);
    const path = pathFor(`${kind}/${parentId}`, file);
    const up = await supabase.storage.from(BUCKET).upload(path, file, { contentType });
    if (up.error) {
      toast.error("Envoi impossible");
      setBusy(false);
      return;
    }
    const { error } = await supabase.from(table).update({ file_path: path, file_type: contentType }).eq("id", replacing.id);
    await supabase.storage.from(BUCKET).remove([error ? path : replacing.file_path]);
    toast[error ? "error" : "success"](error ? "Remplacement impossible" : "Fiche remplacée");
    hidePreview(replacing.id);
    setReplacing(null);
    setBusy(false);
    refresh();
  }

  async function deleteSheet(id: string, path: string) {
    if (!confirm("Supprimer cette fiche ?")) return;
    const { error } = await supabase.from(table).delete().eq("id", id);
    if (!error) await supabase.storage.from(BUCKET).remove([path]);
    if (error) toast.error("Suppression impossible");
    hidePreview(id);
    refresh();
  }

  async function renameSheet(id: string, current: string) {
    const t = prompt("Nouveau titre", current);
    if (!t?.trim()) return;
    const { error } = await supabase.from(table).update({ title: t.trim() }).eq("id", id);
    if (error) toast.error("Renommage impossible");
    refresh();
  }

  async function changeSheetGroup(sheetId: string, nextGroupId: string) {
    if (!resolvedSubjectId) return;
    try {
      const updated = await assignSheetGroupFn({
        data: {
          subjectId: resolvedSubjectId,
          sheetId,
          groupId: nextGroupId || null,
        },
      });
      qc.setQueryData(CLASS_META_QUERY_KEY, updated);
      toast.success(nextGroupId ? "Groupe mis à jour" : "Groupe retiré");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Impossible de modifier le groupe");
    }
  }

  const canUpload = isAdmin || hasUploadAccess;

  return (
    <>
      {isPending && <p className="text-muted-foreground">Chargement des fiches…</p>}
      {isError && (
        <p role="alert" className="text-destructive">
          Impossible de charger les fiches.
        </p>
      )}
      {!isPending && !isError && visibleSheets.length === 0 && (
        <p className="text-muted-foreground">
          {sheets.length > 0 && groupFilter !== "all"
            ? "Aucune fiche dans ce groupe pour l’instant."
            : `Aucune fiche pour ${kind === "subject" ? "cette matière" : "ce chapitre"}.`}
        </p>
      )}

      <div className="space-y-6">
        {visibleSheets.map((s) => {
          const isPdf = isPdfSheet(s.file_type, s.file_path);
          const isImage = isImageSheet(s.file_type, s.file_path);
          const isAudio = isAudioSheet(s.file_type, s.file_path);
          const canPreview = isPdf || isImage || isAudio;
          const loadedUrl = loadedUrls[s.id];
          const isLoadingPreview = loadingPreviewId === s.id;
          const assignedGroupId = meta.sheetGroups[s.id] ?? "";
          const assignedGroupName = assignedGroupId ? groupNameById.get(assignedGroupId) : undefined;

          return (
            <article key={s.id} className="overflow-hidden rounded-lg border bg-card shadow-sm">
              <div className="flex flex-wrap items-center gap-2 border-b px-4 py-3">
                {isAudio ? (
                  <Headphones className="size-5 shrink-0 text-primary" />
                ) : isImage ? (
                  <ImageIcon className="size-5 shrink-0 text-primary" />
                ) : (
                  <FileText className="size-5 shrink-0 text-primary" />
                )}

                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="min-w-0 break-words text-lg font-medium">{s.title}</h2>
                    {assignedGroupName && (
                      <span className="inline-flex items-center gap-1 rounded-full border bg-secondary px-2 py-0.5 text-xs font-medium text-secondary-foreground">
                        <Users className="size-3" />
                        {assignedGroupName}
                      </span>
                    )}
                    {isAudio && (
                      <span className="rounded-full border border-primary/30 bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary">
                        MP3
                      </span>
                    )}
                  </div>
                </div>

                <ProgressBadge itemKey={sheetProgressKey(s.id)} compact />

                <Button
                  size="sm"
                  disabled={downloadingId === s.id}
                  onClick={() => triggerDownload(s)}
                >
                  {isAdmin || hasDownloadAccess ? <Download /> : <Lock />}
                  {downloadingId === s.id ? "Préparation…" : "Télécharger"}
                </Button>

                {(isPdf || isImage) && (
                  <Button asChild size="sm" variant="outline">
                    <Link to="/entrainement/$sheetId" params={{ sheetId: s.id }} search={{ kind, mode: "qcm" }}>
                      <Brain /> M’entraîner
                    </Link>
                  </Button>
                )}

                {isAdmin && (
                  <>
                    {subjectGroups.length > 0 && (
                      <select
                        aria-label={`Groupe de ${s.title}`}
                        value={assignedGroupId}
                        onChange={(e) => changeSheetGroup(s.id, e.target.value)}
                        className="h-8 rounded-md border bg-background px-2 text-xs text-foreground"
                      >
                        <option value="">Sans groupe</option>
                        {subjectGroups.map((g) => (
                          <option key={g.id} value={g.id}>
                            {g.name}
                          </option>
                        ))}
                      </select>
                    )}
                    <Button size="sm" variant="ghost" onClick={() => renameSheet(s.id, s.title)}>
                      Renommer
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      disabled={busy}
                      onClick={() => {
                        setReplacing(s);
                        replaceInput.current?.click();
                      }}
                    >
                      <RefreshCw /> Changer
                    </Button>
                    <Button
                      size="icon"
                      variant="ghost"
                      aria-label="Supprimer"
                      onClick={() => deleteSheet(s.id, s.file_path)}
                    >
                      <Trash2 className="text-destructive" />
                    </Button>
                  </>
                )}
              </div>

              {canPreview && !loadedUrl && (
                <div className="flex flex-col items-center justify-center gap-3 bg-secondary/20 px-4 py-7 text-center">
                  <div className="flex size-11 items-center justify-center rounded-full border bg-card text-primary shadow-xs">
                    {isAudio ? (
                      <Headphones className="size-5" />
                    ) : isImage ? (
                      <ImageIcon className="size-5" />
                    ) : (
                      <FileText className="size-5" />
                    )}
                  </div>
                  <div className="space-y-0.5">
                    <p className="text-sm font-medium text-foreground">
                      {isAudio ? "Fichier audio MP3 prêt à écouter" : isImage ? "Image prête à afficher" : "Fiche PDF prête à afficher"}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Clique sur le bouton ci-dessous pour charger le contenu.
                    </p>
                  </div>
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    disabled={isLoadingPreview}
                    onClick={() => loadPreview(s)}
                    className="gap-2 border shadow-xs"
                  >
                    <Eye className="size-4" />
                    {isLoadingPreview ? "Chargement…" : isAudio ? "Charger l’audio" : "Charger la fiche"}
                  </Button>
                </div>
              )}

              {canPreview && loadedUrl && (
                <div>
                  <div className="flex items-center justify-end border-b bg-secondary/30 px-4 py-1.5">
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      className="h-7 gap-1.5 text-xs text-muted-foreground"
                      onClick={() => hidePreview(s.id)}
                    >
                      <EyeOff className="size-3.5" />
                      Masquer
                    </Button>
                  </div>
                  {isImage ? (
                    <img src={loadedUrl} alt={s.title} className="w-full" />
                  ) : isPdf ? (
                    <PdfPages url={loadedUrl} title={s.title} />
                  ) : isAudio ? (
                    <AudioPlayer url={loadedUrl} title={s.title} />
                  ) : null}
                </div>
              )}
            </article>
          );
        })}
      </div>

      <div className="mt-8 rounded-lg border border-dashed bg-card p-4">
        {canUpload ? (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
              <span className="inline-flex items-center gap-1.5 font-medium text-foreground">
                <Unlock className="size-3.5 text-emerald-600 dark:text-emerald-400" />
                {isAdmin ? "Dépôt de fiche (Mode admin)" : "Dépôt de fiche débloqué (Classe 1B)"}
              </span>
              {!isAdmin && (
                <button
                  type="button"
                  onClick={() => {
                    clearToken("upload");
                    toast.info("Accès dépôt verrouillé");
                  }}
                  className="underline-offset-2 hover:text-foreground hover:underline"
                >
                  Verrouiller
                </button>
              )}
            </div>

            <div className="flex flex-col gap-2 sm:flex-row">
              <Input
                placeholder="Titre de la fiche (optionnel)"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="flex-1"
              />
              {subjectGroups.length > 0 && (
                <select
                  aria-label="Groupe (optionnel)"
                  value={uploadGroupId}
                  onChange={(e) => setUploadGroupId(e.target.value)}
                  className="h-9 rounded-md border bg-background px-3 text-sm text-foreground sm:w-48"
                >
                  <option value="">Sans groupe (toute la 1B)</option>
                  {subjectGroups.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.name}
                    </option>
                  ))}
                </select>
              )}
              <Button disabled={busy} onClick={() => addInput.current?.click()}>
                <Upload /> {busy ? "Envoi…" : "Uploader une fiche"}
              </Button>
              <input
                ref={addInput}
                type="file"
                hidden
                accept={FILE_INPUT_ACCEPT}
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) void addSheet(f);
                  e.target.value = "";
                }}
              />
            </div>
            <p className="text-xs text-muted-foreground">
              Formats acceptés : PDF, images (PNG/JPG), audio MP3, Word et PowerPoint.
            </p>
          </div>
        ) : (
          <div className="flex flex-col items-start justify-between gap-3 sm:flex-row sm:items-center">
            <div>
              <p className="text-sm font-medium text-foreground">Déposer une fiche (Classe 1B)</p>
              <p className="text-xs text-muted-foreground">
                Entre le mot de passe de dépôt de la 1B pour ajouter un PDF, une image ou un audio MP3.
              </p>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setPasswordDialog({ open: true, scope: "upload" })}
            >
              <Lock /> Déposer une fiche
            </Button>
          </div>
        )}
      </div>

      <input
        ref={replaceInput}
        type="file"
        hidden
        accept={FILE_INPUT_ACCEPT}
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void replaceSheet(f);
          e.target.value = "";
        }}
      />

      <ClassPasswordDialog
        open={passwordDialog.open}
        scope={passwordDialog.scope}
        onOpenChange={(open) => setPasswordDialog((prev) => ({ ...prev, open }))}
        onUnlocked={(token) => {
          if (passwordDialog.scope === "download" && passwordDialog.pendingDownloadSheet) {
            void triggerDownload(passwordDialog.pendingDownloadSheet, token);
          }
        }}
      />
    </>
  );
}

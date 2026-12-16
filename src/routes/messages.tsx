import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import {
  Check,
  Download,
  Eye,
  EyeOff,
  FileText,
  Headphones,
  Image as ImageIcon,
  Trash2,
  Users,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Shell, SITE_NAME } from "@/components/Shell";
import { PdfPages } from "@/components/PdfPages";
import { AudioPlayer } from "@/components/AudioPlayer";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/auth";
import { CLASS_META_QUERY_KEY } from "@/lib/use-class-meta";
import {
  approveSuggestionFn,
  listPendingSuggestionsFn,
  rejectSuggestionFn,
} from "@/lib/class.functions";
import { isAudioSheet, isImageSheet, isPdfSheet } from "@/lib/class-schema";

export const Route = createFileRoute("/messages")({
  head: () => ({
    meta: [
      { title: `Messages et validations — ${SITE_NAME}` },
      { name: "description", content: "Fiches suggérées à valider, signalements et messages reçus." },
      { property: "og:title", content: `Messages et validations — ${SITE_NAME}` },
      { property: "og:description", content: "Fiches suggérées à valider, signalements et messages reçus." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: Messages,
});

function Messages() {
  const { isAdmin } = useAuth();
  const qc = useQueryClient();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [previewOpenIds, setPreviewOpenIds] = useState<Record<string, boolean>>({});

  const {
    data: pending = [],
    isPending: isPendingSuggestions,
    isError: isSuggestionsError,
  } = useQuery({
    queryKey: ["pending_suggestions"],
    enabled: isAdmin,
    queryFn: () => listPendingSuggestionsFn(),
  });

  const { data = [], isPending, isError } = useQuery({
    queryKey: ["site_feedback"],
    enabled: isAdmin,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("site_feedback")
        .select("id,kind,message,email,page_path,created_at")
        .order("created_at", { ascending: false })
        .limit(200);
      if (error) throw error;
      return data;
    },
  });

  async function handleApprove(suggestionId: string) {
    setBusyId(suggestionId);
    try {
      const res = await approveSuggestionFn({ data: { suggestionId } });
      qc.setQueryData(CLASS_META_QUERY_KEY, res.meta);
      await qc.invalidateQueries({ queryKey: ["pending_suggestions"] });
      toast.success("Fiche validée et publiée sur le site !");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Validation impossible");
    } finally {
      setBusyId(null);
    }
  }

  async function handleReject(suggestionId: string, title: string) {
    if (!confirm(`Refuser et supprimer la suggestion « ${title} » ?`)) return;
    setBusyId(suggestionId);
    try {
      const res = await rejectSuggestionFn({ data: { suggestionId } });
      qc.setQueryData(CLASS_META_QUERY_KEY, res.meta);
      await qc.invalidateQueries({ queryKey: ["pending_suggestions"] });
      toast.success("Suggestion refusée et supprimée.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Refus impossible");
    } finally {
      setBusyId(null);
    }
  }

  async function remove(id: string) {
    if (!confirm("Supprimer ce message ?")) return;
    const { error } = await supabase.from("site_feedback").delete().eq("id", id);
    if (error) toast.error("Suppression impossible");
    await qc.invalidateQueries({ queryKey: ["site_feedback"] });
  }

  return (
    <Shell>
      <h1 className="mb-6 text-2xl font-semibold sm:text-4xl">Validations et messages</h1>

      {!isAdmin ? (
        <p className="text-muted-foreground">Cette page est réservée aux administrateurs.</p>
      ) : (
        <div className="space-y-10">
          <section className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-xl font-semibold sm:text-2xl">Fiches suggérées à valider</h2>
              <span className="rounded-full bg-secondary px-2.5 py-0.5 text-xs font-medium text-secondary-foreground">
                {pending.length}
              </span>
            </div>

            {isPendingSuggestions ? (
              <p className="text-muted-foreground">Chargement des suggestions…</p>
            ) : isSuggestionsError ? (
              <p role="alert" className="text-destructive">Impossible de charger les fiches suggérées.</p>
            ) : pending.length === 0 ? (
              <p className="text-muted-foreground">Aucune fiche en attente de validation.</p>
            ) : (
              <ul className="space-y-4">
                {pending.map((item) => {
                  const isPdf = isPdfSheet(item.fileType, item.filePath);
                  const isImage = isImageSheet(item.fileType, item.filePath);
                  const isAudio = isAudioSheet(item.fileType, item.filePath);
                  const canPreview = Boolean(item.previewUrl && (isPdf || isImage || isAudio));
                  const previewOpen = Boolean(previewOpenIds[item.id]);

                  return (
                    <li
                      key={item.id}
                      className="overflow-hidden rounded-lg border bg-card text-card-foreground shadow-sm dark:bg-zinc-950 dark:text-white"
                    >
                      <div className="flex flex-col gap-3 p-4 sm:flex-row sm:flex-wrap sm:items-start sm:justify-between">
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            {isAudio ? (
                              <Headphones className="size-4 shrink-0 text-primary" />
                            ) : isImage ? (
                              <ImageIcon className="size-4 shrink-0 text-primary" />
                            ) : (
                              <FileText className="size-4 shrink-0 text-primary" />
                            )}
                            <h3 className="break-words text-base font-semibold sm:text-lg">{item.title}</h3>
                            {item.groupName && (
                              <span className="inline-flex items-center gap-1 rounded-full border bg-secondary px-2 py-0.5 text-xs font-medium text-secondary-foreground">
                                <Users className="size-3" />
                                {item.groupName}
                              </span>
                            )}
                            {isAudio && (
                              <span className="rounded-full border border-primary/30 bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary">
                                MP3
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-muted-foreground dark:text-zinc-300">
                            Destination :{" "}
                            <strong className="text-foreground dark:text-white">
                              {item.chapterName ? `${item.subjectName} → ${item.chapterName}` : `${item.subjectName} (fiche de matière)`}
                            </strong>{" "}
                            · {new Date(item.createdAt).toLocaleString("fr-FR")}
                          </p>
                          {item.authorNote && (
                            <p className="text-sm text-foreground/90 dark:text-zinc-100">
                              Proposé par : <strong>{item.authorNote}</strong>
                            </p>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          {canPreview && (
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              onClick={() =>
                                setPreviewOpenIds((prev) => ({ ...prev, [item.id]: !prev[item.id] }))
                              }
                            >
                              {previewOpen ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                              {previewOpen ? "Masquer" : "Aperçu"}
                            </Button>
                          )}
                          {item.downloadUrl && (
                            <Button asChild size="sm" variant="outline">
                              <a href={item.downloadUrl} rel="noopener noreferrer">
                                <Download className="size-4" /> Télécharger
                              </a>
                            </Button>
                          )}
                          <Button
                            type="button"
                            size="sm"
                            disabled={busyId === item.id}
                            onClick={() => void handleApprove(item.id)}
                            className="bg-emerald-600 text-white hover:bg-emerald-700"
                          >
                            <Check className="size-4" /> Valider
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="destructive"
                            disabled={busyId === item.id}
                            onClick={() => void handleReject(item.id, item.title)}
                          >
                            <X className="size-4" /> Refuser
                          </Button>
                        </div>
                      </div>

                      {previewOpen && item.previewUrl && (
                        <div className="border-t dark:bg-zinc-950">
                          {isImage ? (
                            <img src={item.previewUrl} alt={item.title} className="w-full" />
                          ) : isPdf ? (
                            <PdfPages url={item.previewUrl} title={item.title} />
                          ) : isAudio ? (
                            <AudioPlayer url={item.previewUrl} title={item.title} />
                          ) : null}
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          <section className="space-y-4 border-t pt-8">
            <h2 className="text-xl font-semibold sm:text-2xl">Signalements et messages texte</h2>
            {isPending ? (
              <p className="text-muted-foreground">Chargement…</p>
            ) : isError ? (
              <p role="alert" className="text-destructive">Impossible de charger les messages.</p>
            ) : data.length === 0 ? (
              <p className="text-muted-foreground">Aucun message.</p>
            ) : (
              <ul className="space-y-4">
                {data.map((m) => (
                  <li
                    key={m.id}
                    className="rounded-lg border bg-card p-4 text-card-foreground shadow-sm dark:bg-zinc-950 dark:text-white"
                  >
                    <div className="mb-2 flex flex-wrap items-center gap-2 text-sm text-muted-foreground dark:text-zinc-300">
                      <span className="rounded bg-accent px-2 py-0.5 text-accent-foreground">
                        {m.kind === "problem" ? "Problème" : "Suggestion"}
                      </span>
                      <span>{new Date(m.created_at).toLocaleString("fr-FR")}</span>
                      <Link to={m.page_path} className="underline">
                        {m.page_path}
                      </Link>
                      <Button
                        className="ml-auto"
                        size="icon"
                        variant="ghost"
                        aria-label="Supprimer le message"
                        onClick={() => void remove(m.id)}
                      >
                        <Trash2 className="text-destructive" />
                      </Button>
                    </div>
                    <p className="whitespace-pre-wrap break-words">{m.message}</p>
                    {m.email && (
                      <a href={`mailto:${m.email}`} className="mt-2 inline-block break-all text-sm underline">
                        {m.email}
                      </a>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      )}
    </Shell>
  );
}

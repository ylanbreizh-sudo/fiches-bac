import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Shell, SITE_NAME } from "@/components/Shell";
import { ItemList } from "@/components/ItemList";
import { GroupBar } from "@/components/GroupBar";
import { useAuth } from "@/lib/auth";
import { SheetList } from "@/components/SheetList";
import { moveChapter, sortChapters } from "@/lib/chapter-order";
import { CLASS_META_QUERY_KEY, useClassMeta } from "@/lib/use-class-meta";
import { assignChapterGroupFn } from "@/lib/class.functions";
import { chapterProgressKey, subjectProgressKey, summarizeProgress, useStudyProgress } from "@/lib/progress";
import { ProgressBadge } from "@/components/ProgressBadge";

export const Route = createFileRoute("/matiere/$subjectId")({
  head: () => ({
    meta: [
      { title: `Chapitres — ${SITE_NAME}` },
      { name: "description", content: "Les chapitres de cette matière et leurs fiches de révision." },
      { property: "og:title", content: `Chapitres — ${SITE_NAME}` },
      { property: "og:description", content: "Les chapitres de cette matière et leurs fiches de révision." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: SubjectPage,
});

function SubjectPage() {
  const { subjectId } = Route.useParams();
  const { isAdmin } = useAuth();
  const qc = useQueryClient();
  const { meta } = useClassMeta();
  const { map: progressMap } = useStudyProgress();

  const [moving, setMoving] = useState(false);
  const [selectedGroup, setSelectedGroup] = useState("all");
  const [newChapterGroupId, setNewChapterGroupId] = useState("");

  const { data } = useQuery({
    queryKey: ["subject", subjectId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("subjects")
        .select("id,name,chapters(id,name,position,created_at,sheets(count))")
        .eq("id", subjectId)
        .single();
      if (error) throw error;
      return data;
    },
  });

  const run = async (p: PromiseLike<{ error: unknown }>) => {
    const { error } = await p;
    if (error) toast.error("Action impossible");
    qc.invalidateQueries({ queryKey: ["subject", subjectId] });
  };

  const groups = meta.groupsBySubject[subjectId] ?? [];
  const groupNameById = new Map(groups.map((g) => [g.id, g.name]));
  const chapters = sortChapters(data?.chapters ?? []);
  const visibleChapters = chapters.filter((chapter) => {
    if (selectedGroup === "all") return true;
    const assigned = meta.chapterGroups[chapter.id] ?? "";
    if (selectedGroup === "none") return !assigned;
    return assigned === selectedGroup;
  });

  const progressSummary = summarizeProgress(
    progressMap,
    visibleChapters.map((c) => chapterProgressKey(c.id)),
  );

  async function reorder(id: string, direction: -1 | 1) {
    if (moving || selectedGroup !== "all") return;
    setMoving(true);
    try {
      const { error } = await supabase.rpc("reorder_chapters", {
        _subject_id: subjectId,
        _chapter_ids: moveChapter(chapters, id, direction).map((chapter) => chapter.id),
      });
      if (error) throw error;
      await qc.invalidateQueries({ queryKey: ["subject", subjectId] });
    } catch {
      toast.error("Impossible de changer l’ordre des chapitres");
    } finally {
      setMoving(false);
    }
  }

  async function handleAddChapter(name: string) {
    const position = Math.max(-1, ...chapters.map((chapter) => chapter.position)) + 1;
    const { data: created, error } = await supabase
      .from("chapters")
      .insert({ name, subject_id: subjectId, position })
      .select("id")
      .single();
    if (error || !created) {
      toast.error("Action impossible");
      return;
    }
    if (newChapterGroupId) {
      try {
        const updated = await assignChapterGroupFn({
          data: { subjectId, chapterId: created.id, groupId: newChapterGroupId },
        });
        qc.setQueryData(CLASS_META_QUERY_KEY, updated);
      } catch {
        toast.error("Chapitre créé, mais impossible d’associer le groupe");
      }
    }
    qc.invalidateQueries({ queryKey: ["subject", subjectId] });
  }

  async function handleChapterGroupChange(chapterId: string, groupId: string) {
    try {
      const updated = await assignChapterGroupFn({
        data: { subjectId, chapterId, groupId: groupId || null },
      });
      qc.setQueryData(CLASS_META_QUERY_KEY, updated);
      toast.success(groupId ? "Groupe du chapitre mis à jour" : "Groupe retiré");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Impossible de modifier le groupe");
    }
  }

  const activeDefaultGroupId = selectedGroup !== "all" && selectedGroup !== "none" ? selectedGroup : "";

  return (
    <Shell>
      <Link to="/" className="text-sm text-muted-foreground hover:text-foreground">
        ← Matières
      </Link>
      <div className="mb-5 mt-2 flex flex-col gap-3 sm:mb-6 sm:flex-row sm:flex-wrap sm:items-end sm:justify-between">
        <div className="flex flex-wrap items-center gap-2.5">
          <h1 className="break-words text-2xl font-semibold sm:text-4xl">{data?.name ?? "…"}</h1>
          <ProgressBadge itemKey={subjectProgressKey(subjectId)} />
        </div>
        {progressSummary.total > 0 && progressSummary.tracked > 0 && (
          <div className="flex items-center gap-3 text-xs text-muted-foreground">
            <span>
              Suivi perso : <strong className="text-foreground">{progressSummary.mastered}/{progressSummary.total}</strong> maîtrisé(s)
            </span>
            <div className="h-2 w-24 overflow-hidden rounded-full bg-secondary">
              <div
                className="h-full bg-emerald-500 transition-all"
                style={{ width: `${Math.round((progressSummary.mastered / progressSummary.total) * 100)}%` }}
              />
            </div>
          </div>
        )}
      </div>

      <GroupBar
        subjectId={subjectId}
        groups={groups}
        selectedGroup={selectedGroup}
        onSelectGroup={setSelectedGroup}
        isAdmin={isAdmin}
      />

      <h2 className="mb-3 text-xl font-semibold sm:mb-4 sm:text-2xl">Chapitres</h2>
      <ItemList
        onMove={selectedGroup === "all" ? reorder : undefined}
        moving={moving}
        isAdmin={isAdmin}
        empty={
          chapters.length > 0 && selectedGroup !== "all"
            ? "Aucun chapitre dans ce groupe pour l'instant."
            : "Aucun chapitre pour l'instant."
        }
        addLabel="Nouveau chapitre"
        extraAddField={
          groups.length > 0 ? (
            <select
              aria-label="Groupe du chapitre (optionnel)"
              value={newChapterGroupId}
              onChange={(e) => setNewChapterGroupId(e.target.value)}
              className="h-9 rounded-md border bg-background px-3 text-sm text-foreground sm:w-48"
            >
              <option value="">Sans groupe (toute la 1B)</option>
              {groups.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name}
                </option>
              ))}
            </select>
          ) : undefined
        }
        items={visibleChapters.map((c) => {
          const assignedGroupId = meta.chapterGroups[c.id] ?? "";
          const assignedGroupName = assignedGroupId ? groupNameById.get(assignedGroupId) : undefined;
          return {
            id: c.id,
            name: c.name,
            to: "/chapitre/$chapterId",
            params: { chapterId: c.id },
            meta: `${(c.sheets as unknown as { count: number }[])[0]?.count ?? 0} fiche(s)`,
            badge: assignedGroupName,
            progressKey: chapterProgressKey(c.id),
            extraActions:
              groups.length > 0 ? (
                <select
                  aria-label={`Groupe du chapitre ${c.name}`}
                  value={assignedGroupId}
                  onChange={(e) => void handleChapterGroupChange(c.id, e.target.value)}
                  className="h-8 rounded-md border bg-background px-2 text-xs text-foreground"
                >
                  <option value="">Sans groupe</option>
                  {groups.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.name}
                    </option>
                  ))}
                </select>
              ) : undefined,
          };
        })}
        onAdd={handleAddChapter}
        onRename={(id, name) => run(supabase.from("chapters").update({ name }).eq("id", id))}
        onDelete={(id) => run(supabase.from("chapters").delete().eq("id", id))}
      />
      <section className="mt-8 border-t pt-6 sm:mt-10 sm:pt-8">
        <h2 className="mb-3 text-xl font-semibold sm:mb-4 sm:text-2xl">Fiches de la matière</h2>
        <SheetList
          parentId={subjectId}
          subjectId={subjectId}
          kind="subject"
          isAdmin={isAdmin}
          groupFilter={selectedGroup}
          defaultGroupId={activeDefaultGroupId}
        />
      </section>
    </Shell>
  );
}

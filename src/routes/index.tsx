import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { BellRing } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Shell, SITE_NAME } from "@/components/Shell";
import { ItemList, type ListItem } from "@/components/ItemList";
import { GlobalSearch } from "@/components/GlobalSearch";
import { useAuth } from "@/lib/auth";
import {
  chapterProgressKey,
  isPriorityStudyStatus,
  studyStatusPriority,
  subjectProgressKey,
  summarizeProgress,
  useStudyProgress,
} from "@/lib/progress";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: `${SITE_NAME} — par matière et chapitre` },
      { name: "description", content: "Toutes mes fiches de révision, classées par matière et par chapitre." },
      { property: "og:title", content: SITE_NAME },
      { property: "og:description", content: "Fiches de révision classées par matière et par chapitre." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

function Index() {
  const { isAdmin } = useAuth();
  const qc = useQueryClient();
  const { map: progressMap, getStatus } = useStudyProgress();

  const { data = [] } = useQuery({
    queryKey: ["subjects"],
    queryFn: async () => {
      const { data, error } = await supabase.from("subjects").select("id,name,chapters(id)").order("name");
      if (error) throw error;
      return data;
    },
  });

  const run = async (p: PromiseLike<{ error: unknown }>) => {
    const { error } = await p;
    if (error) toast.error("Action impossible");
    qc.invalidateQueries({ queryKey: ["subjects"] });
  };

  const toItem = (s: (typeof data)[number]): ListItem & { _priority: number; _isPriority: boolean } => {
    const chapterIds = (s.chapters as unknown as { id: string }[]).map((c) => c.id);
    const summary = summarizeProgress(
      progressMap,
      chapterIds.map((id) => chapterProgressKey(id)),
    );
    const subjectStatus = getStatus(subjectProgressKey(s.id));
    const metaParts = [`${chapterIds.length} chapitre(s)`];
    if (summary.exam > 0) metaParts.push(`${summary.exam} éval`);
    if (summary.mastered > 0) metaParts.push(`${summary.mastered} maîtrisé(s)`);

    const priority = isPriorityStudyStatus(subjectStatus);
    return {
      id: s.id,
      name: s.name,
      to: "/matiere/$subjectId",
      params: { subjectId: s.id },
      meta: metaParts.join(" · "),
      progressKey: subjectProgressKey(s.id),
      highlight: priority ? subjectStatus : undefined,
      _priority: studyStatusPriority(subjectStatus),
      _isPriority: priority,
    };
  };

  const allItems = data.map(toItem);
  const priorityItems = allItems
    .filter((item) => item._isPriority)
    .sort((a, b) => a._priority - b._priority || a.name.localeCompare(b.name, "fr"));
  const regularItems = allItems.filter((item) => !item._isPriority);

  const onAdd = (name: string) => run(supabase.from("subjects").insert({ name }));
  const onRename = (id: string, name: string) => run(supabase.from("subjects").update({ name }).eq("id", id));
  const onDelete = (id: string) => run(supabase.from("subjects").delete().eq("id", id));

  return (
    <Shell>
      <h1 className="mb-1.5 text-2xl font-semibold sm:mb-2 sm:text-4xl">Matières</h1>
      <p className="mb-5 text-sm text-muted-foreground sm:mb-6 sm:text-base">
        Choisis une matière pour voir ses chapitres — ou recherche directement une fiche.
      </p>
      <GlobalSearch />

      {priorityItems.length > 0 && (
        <section className="mb-8 space-y-3">
          <div className="flex items-center gap-2">
            <BellRing className="size-4 text-primary sm:size-5" />
            <h2 className="text-xl font-semibold sm:text-2xl">En avant — Évaluations & révisions</h2>
          </div>
          <ItemList
            isAdmin={isAdmin}
            empty=""
            addLabel="Nouvelle matière"
            hideAddForm
            items={priorityItems}
            onAdd={onAdd}
            onRename={onRename}
            onDelete={onDelete}
          />
        </section>
      )}

      {priorityItems.length > 0 && (
        <h2 className="mb-3 text-xl font-semibold sm:text-2xl">Autres matières</h2>
      )}

      <ItemList
        isAdmin={isAdmin}
        empty={priorityItems.length > 0 ? "" : "Aucune matière pour l'instant."}
        addLabel="Nouvelle matière"
        items={regularItems}
        onAdd={onAdd}
        onRename={onRename}
        onDelete={onDelete}
      />
    </Shell>
  );
}

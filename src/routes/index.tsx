import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Shell, SITE_NAME } from "@/components/Shell";
import { ItemList } from "@/components/ItemList";
import { GlobalSearch } from "@/components/GlobalSearch";
import { useAuth } from "@/lib/auth";
import { chapterProgressKey, summarizeProgress, useStudyProgress } from "@/lib/progress";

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
  const { map: progressMap } = useStudyProgress();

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

  return (
    <Shell>
      <h1 className="mb-2 text-4xl font-semibold">Matières</h1>
      <p className="mb-6 text-muted-foreground">Choisis une matière pour voir ses chapitres — ou recherche directement une fiche.</p>
      <GlobalSearch />
      <ItemList
        isAdmin={isAdmin}
        empty="Aucune matière pour l'instant."
        addLabel="Nouvelle matière"
        items={data.map((s) => {
          const chapterIds = (s.chapters as unknown as { id: string }[]).map((c) => c.id);
          const summary = summarizeProgress(
            progressMap,
            chapterIds.map((id) => chapterProgressKey(id)),
          );
          const metaParts = [`${chapterIds.length} chapitre(s)`];
          if (summary.mastered > 0) metaParts.push(`${summary.mastered} maîtrisé(s)`);
          return {
            id: s.id,
            name: s.name,
            to: "/matiere/$subjectId",
            params: { subjectId: s.id },
            meta: metaParts.join(" · "),
          };
        })}
        onAdd={(name) => run(supabase.from("subjects").insert({ name }))}
        onRename={(id, name) => run(supabase.from("subjects").update({ name }).eq("id", id))}
        onDelete={(id) => run(supabase.from("subjects").delete().eq("id", id))}
      />
    </Shell>
  );
}

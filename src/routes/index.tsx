import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Shell, SITE_NAME } from "@/components/Shell";
import { ItemList } from "@/components/ItemList";
import { useAuth } from "@/lib/auth";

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
  const { data = [] } = useQuery({
    queryKey: ["subjects"],
    queryFn: async () => {
      const { data, error } = await supabase.from("subjects").select("id,name,chapters(count)").order("name");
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
      <p className="mb-8 text-muted-foreground">Choisis une matière pour voir ses chapitres.</p>
      <ItemList
        isAdmin={isAdmin}
        empty="Aucune matière pour l'instant."
        addLabel="Nouvelle matière"
        items={data.map((s) => ({
          id: s.id, name: s.name, to: "/matiere/$subjectId", params: { subjectId: s.id },
          meta: `${(s.chapters as unknown as { count: number }[])[0]?.count ?? 0} chapitre(s)`,
        }))}
        onAdd={(name) => run(supabase.from("subjects").insert({ name }))}
        onRename={(id, name) => run(supabase.from("subjects").update({ name }).eq("id", id))}
        onDelete={(id) => run(supabase.from("subjects").delete().eq("id", id))}
      />
    </Shell>
  );
}

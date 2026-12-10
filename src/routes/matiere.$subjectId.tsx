import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Shell, SITE_NAME } from "@/components/Shell";
import { ItemList } from "@/components/ItemList";
import { useAuth } from "@/lib/auth";
import { SheetList } from "@/components/SheetList";
import { moveChapter, sortChapters } from "@/lib/chapter-order";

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
  const [moving, setMoving] = useState(false);
  const { data } = useQuery({
    queryKey: ["subject", subjectId],
    queryFn: async () => {
      const { data, error } = await supabase.from("subjects")
        .select("id,name,chapters(id,name,position,created_at,sheets(count))").eq("id", subjectId).single();
      if (error) throw error;
      return data;
    },
  });
  const run = async (p: PromiseLike<{ error: unknown }>) => {
    const { error } = await p;
    if (error) toast.error("Action impossible");
    qc.invalidateQueries({ queryKey: ["subject", subjectId] });
  };
  const chapters = sortChapters(data?.chapters ?? []);
  async function reorder(id: string, direction: -1 | 1) {
    if (moving) return;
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

  return (
    <Shell>
      <Link to="/" className="text-sm text-muted-foreground hover:text-foreground">← Matières</Link>
      <h1 className="mb-8 mt-2 text-4xl font-semibold">{data?.name ?? "…"}</h1>
      <h2 className="mb-4 text-2xl font-semibold">Chapitres</h2>
      <ItemList
        onMove={reorder}
        moving={moving}
        isAdmin={isAdmin}
        empty="Aucun chapitre pour l'instant."
        addLabel="Nouveau chapitre"
        items={chapters.map((c) => ({
          id: c.id, name: c.name, to: "/chapitre/$chapterId", params: { chapterId: c.id },
          meta: `${(c.sheets as unknown as { count: number }[])[0]?.count ?? 0} fiche(s)`,
        }))}
        onAdd={(name) => run(supabase.from("chapters").insert({ name, subject_id: subjectId, position: Math.max(-1, ...chapters.map((chapter) => chapter.position)) + 1 }))}
        onRename={(id, name) => run(supabase.from("chapters").update({ name }).eq("id", id))}
        onDelete={(id) => run(supabase.from("chapters").delete().eq("id", id))}
      />
      <section className="mt-10 border-t pt-8">
        <h2 className="mb-4 text-2xl font-semibold">Fiches de la matière</h2>
        <SheetList parentId={subjectId} kind="subject" isAdmin={isAdmin} />
      </section>
    </Shell>
  );
}

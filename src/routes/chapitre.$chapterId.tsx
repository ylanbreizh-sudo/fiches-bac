import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Shell, SITE_NAME } from "@/components/Shell";
import { SheetList } from "@/components/SheetList";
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

function ChapterPage() {
  const { chapterId } = Route.useParams();
  const { isAdmin } = useAuth();
  const { data } = useQuery({
    queryKey: ["chapter", chapterId],
    queryFn: async () => {
      const { data, error } = await supabase.from("chapters")
        .select("id,name,subject_id,subjects(name)").eq("id", chapterId).single();
      if (error) throw error;
      return data;
    },
  });
  return (
    <Shell>
      {data && <Link to="/matiere/$subjectId" params={{ subjectId: data.subject_id }} className="text-sm text-muted-foreground hover:text-foreground">← {data.subjects?.name}</Link>}
      <h1 className="mb-8 mt-2 break-words text-4xl font-semibold">{data?.name ?? "…"}</h1>
      <SheetList parentId={chapterId} kind="chapter" isAdmin={isAdmin} />
    </Shell>
  );
}

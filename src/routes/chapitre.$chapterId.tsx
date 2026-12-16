import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Users } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Shell, SITE_NAME } from "@/components/Shell";
import { SheetList } from "@/components/SheetList";
import { GroupBar } from "@/components/GroupBar";
import { ProgressBadge } from "@/components/ProgressBadge";
import { useAuth } from "@/lib/auth";
import { useClassMeta } from "@/lib/use-class-meta";
import { chapterProgressKey } from "@/lib/progress";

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
  const { meta } = useClassMeta();
  const [selectedGroup, setSelectedGroup] = useState("all");

  const { data } = useQuery({
    queryKey: ["chapter", chapterId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("chapters")
        .select("id,name,subject_id,subjects(name)")
        .eq("id", chapterId)
        .single();
      if (error) throw error;
      return data;
    },
  });

  const subjectId = data?.subject_id;
  const groups = subjectId ? (meta.groupsBySubject[subjectId] ?? []) : [];
  const chapterGroupId = meta.chapterGroups[chapterId] ?? "";
  const chapterGroupName = chapterGroupId ? groups.find((g) => g.id === chapterGroupId)?.name : undefined;

  const defaultUploadGroup =
    selectedGroup !== "all" && selectedGroup !== "none" ? selectedGroup : chapterGroupId;

  return (
    <Shell>
      {data && (
        <Link
          to="/matiere/$subjectId"
          params={{ subjectId: data.subject_id }}
          className="text-sm text-muted-foreground hover:text-foreground"
        >
          ← {data.subjects?.name}
        </Link>
      )}
      <div className="mb-5 mt-2 flex flex-col gap-3 sm:mb-6 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2.5">
          <h1 className="break-words text-2xl font-semibold sm:text-4xl">{data?.name ?? "…"}</h1>
          {chapterGroupName && (
            <span className="inline-flex items-center gap-1 rounded-full border bg-secondary px-2.5 py-1 text-xs font-medium text-secondary-foreground">
              <Users className="size-3.5" />
              {chapterGroupName}
            </span>
          )}
        </div>
        <ProgressBadge itemKey={chapterProgressKey(chapterId)} />
      </div>

      {subjectId && (
        <GroupBar
          subjectId={subjectId}
          groups={groups}
          selectedGroup={selectedGroup}
          onSelectGroup={setSelectedGroup}
          isAdmin={isAdmin}
        />
      )}

      <SheetList
        parentId={chapterId}
        subjectId={subjectId}
        kind="chapter"
        isAdmin={isAdmin}
        groupFilter={selectedGroup}
        defaultGroupId={defaultUploadGroup}
      />
    </Shell>
  );
}

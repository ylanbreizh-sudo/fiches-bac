import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { BookOpen, FileText, FolderOpen, Headphones, Image as ImageIcon, Search, Users, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Input } from "@/components/ui/input";
import { isAudioSheet, isImageSheet } from "@/lib/class-schema";
import { useClassMeta } from "@/lib/use-class-meta";

function normalizeSearch(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

export function GlobalSearch() {
  const [query, setQuery] = useState("");
  const [activated, setActivated] = useState(false);
  const { meta } = useClassMeta();

  const { data, isFetching } = useQuery({
    queryKey: ["global-search-index"],
    enabled: activated || query.trim().length > 0,
    staleTime: 5 * 60 * 1000,
    queryFn: async () => {
      const [subjectsRes, chaptersRes, sheetsRes, subjectSheetsRes] = await Promise.all([
        supabase.from("subjects").select("id,name").order("name"),
        supabase.from("chapters").select("id,name,subject_id").order("name"),
        supabase.from("sheets").select("id,title,chapter_id,file_path,file_type").order("title"),
        supabase.from("subject_sheets").select("id,title,subject_id,file_path,file_type").order("title"),
      ]);
      if (subjectsRes.error) throw subjectsRes.error;
      if (chaptersRes.error) throw chaptersRes.error;
      if (sheetsRes.error) throw sheetsRes.error;
      if (subjectSheetsRes.error) throw subjectSheetsRes.error;
      return {
        subjects: subjectsRes.data,
        chapters: chaptersRes.data,
        sheets: sheetsRes.data,
        subjectSheets: subjectSheetsRes.data,
      };
    },
  });

  const normalizedQuery = normalizeSearch(query);

  const results = useMemo(() => {
    if (!normalizedQuery || !data) return [];

    const subjectNameById = new Map(data.subjects.map((s) => [s.id, s.name]));
    const chapterById = new Map(data.chapters.map((c) => [c.id, c]));
    const groupNameById = new Map<string, string>();
    for (const groups of Object.values(meta.groupsBySubject)) {
      for (const group of groups) groupNameById.set(group.id, group.name);
    }

    type SearchHit = {
      key: string;
      kind: "subject" | "chapter" | "sheet";
      title: string;
      subtitle?: string | undefined;
      groupName?: string | undefined;
      fileKind?: "audio" | "image" | "doc" | undefined;
    } & (
      | { to: "/matiere/$subjectId"; params: { subjectId: string } }
      | { to: "/chapitre/$chapterId"; params: { chapterId: string } }
    );

    const hits: SearchHit[] = [];

    for (const s of data.subjects) {
      if (normalizeSearch(s.name).includes(normalizedQuery)) {
        hits.push({
          key: `sub:${s.id}`,
          kind: "subject",
          title: s.name,
          subtitle: "Matière",
          to: "/matiere/$subjectId",
          params: { subjectId: s.id },
        });
      }
    }

    for (const c of data.chapters) {
      const subjectName = subjectNameById.get(c.subject_id) ?? "";
      const chapterGroupId = meta.chapterGroups[c.id];
      const groupName = chapterGroupId ? groupNameById.get(chapterGroupId) : undefined;
      const haystack = normalizeSearch(`${c.name} ${subjectName} ${groupName ?? ""}`);
      if (haystack.includes(normalizedQuery)) {
        hits.push({
          key: `chap:${c.id}`,
          kind: "chapter",
          title: c.name,
          subtitle: subjectName ? `${subjectName} · Chapitre` : "Chapitre",
          groupName,
          to: "/chapitre/$chapterId",
          params: { chapterId: c.id },
        });
      }
    }

    for (const sh of data.sheets) {
      const chapter = chapterById.get(sh.chapter_id);
      const subjectName = chapter ? (subjectNameById.get(chapter.subject_id) ?? "") : "";
      const sheetGroupId = meta.sheetGroups[sh.id];
      const groupName = sheetGroupId ? groupNameById.get(sheetGroupId) : undefined;
      const haystack = normalizeSearch(`${sh.title} ${chapter?.name ?? ""} ${subjectName} ${groupName ?? ""}`);
      if (haystack.includes(normalizedQuery)) {
        hits.push({
          key: `sheet:${sh.id}`,
          kind: "sheet",
          title: sh.title,
          subtitle: [subjectName, chapter?.name].filter(Boolean).join(" → "),
          groupName,
          fileKind: isAudioSheet(sh.file_type, sh.file_path)
            ? "audio"
            : isImageSheet(sh.file_type, sh.file_path)
              ? "image"
              : "doc",
          to: "/chapitre/$chapterId",
          params: { chapterId: sh.chapter_id },
        });
      }
    }

    for (const sh of data.subjectSheets) {
      const subjectName = subjectNameById.get(sh.subject_id) ?? "";
      const sheetGroupId = meta.sheetGroups[sh.id];
      const groupName = sheetGroupId ? groupNameById.get(sheetGroupId) : undefined;
      const haystack = normalizeSearch(`${sh.title} ${subjectName} ${groupName ?? ""}`);
      if (haystack.includes(normalizedQuery)) {
        hits.push({
          key: `subsheet:${sh.id}`,
          kind: "sheet",
          title: sh.title,
          subtitle: subjectName ? `${subjectName} · Fiche de matière` : "Fiche de matière",
          groupName,
          fileKind: isAudioSheet(sh.file_type, sh.file_path)
            ? "audio"
            : isImageSheet(sh.file_type, sh.file_path)
              ? "image"
              : "doc",
          to: "/matiere/$subjectId",
          params: { subjectId: sh.subject_id },
        });
      }
    }

    return hits.slice(0, 14);
  }, [data, meta.chapterGroups, meta.groupsBySubject, meta.sheetGroups, normalizedQuery]);

  return (
    <div className="mb-8">
      <div className="relative">
        <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          type="search"
          aria-label="Rechercher une matière, un chapitre ou une fiche"
          placeholder="Rechercher une matière, un chapitre, une fiche…"
          value={query}
          onFocus={() => setActivated(true)}
          onChange={(e) => {
            setActivated(true);
            setQuery(e.target.value);
          }}
          className="h-11 bg-card pl-9 pr-9 shadow-xs dark:bg-zinc-950 dark:text-white"
        />
        {query && (
          <button
            type="button"
            aria-label="Effacer la recherche"
            onClick={() => setQuery("")}
            className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded p-1 text-muted-foreground hover:text-foreground"
          >
            <X className="size-4" />
          </button>
        )}
      </div>

      {normalizedQuery.length > 0 && (
        <div className="mt-2 overflow-hidden rounded-lg border bg-card shadow-sm dark:bg-zinc-950 dark:text-white">
          {isFetching && !data ? (
            <p className="p-4 text-sm text-muted-foreground">Recherche en cours…</p>
          ) : results.length === 0 ? (
            <p className="p-4 text-sm text-muted-foreground">Aucun résultat pour « {query.trim()} ».</p>
          ) : (
            <ul className="divide-y">
              {results.map((hit) => {
                const content = (
                  <>
                    {hit.kind === "subject" ? (
                      <BookOpen className="size-4 shrink-0 text-primary" />
                    ) : hit.kind === "chapter" ? (
                      <FolderOpen className="size-4 shrink-0 text-primary" />
                    ) : hit.fileKind === "audio" ? (
                      <Headphones className="size-4 shrink-0 text-primary" />
                    ) : hit.fileKind === "image" ? (
                      <ImageIcon className="size-4 shrink-0 text-primary" />
                    ) : (
                      <FileText className="size-4 shrink-0 text-primary" />
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="truncate font-medium text-foreground">{hit.title}</span>
                        {hit.groupName && (
                          <span className="inline-flex items-center gap-1 rounded-full border bg-secondary px-2 py-0.5 text-[11px] font-medium text-secondary-foreground">
                            <Users className="size-2.5" />
                            {hit.groupName}
                          </span>
                        )}
                      </div>
                      {hit.subtitle && (
                        <div className="truncate text-xs text-muted-foreground">{hit.subtitle}</div>
                      )}
                    </div>
                  </>
                );
                return (
                  <li key={hit.key}>
                    {hit.to === "/matiere/$subjectId" ? (
                      <Link
                        to="/matiere/$subjectId"
                        params={hit.params}
                        className="flex items-center gap-3 px-4 py-3 transition hover:bg-secondary/60"
                      >
                        {content}
                      </Link>
                    ) : (
                      <Link
                        to="/chapitre/$chapterId"
                        params={hit.params}
                        className="flex items-center gap-3 px-4 py-3 transition hover:bg-secondary/60"
                      >
                        {content}
                      </Link>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}

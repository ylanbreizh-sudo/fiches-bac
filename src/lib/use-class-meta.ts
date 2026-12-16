import { useQuery } from "@tanstack/react-query";
import { getClassMeta } from "@/lib/class.functions";
import type { PublicClassMeta } from "@/lib/class-schema";

export const CLASS_META_QUERY_KEY = ["class-meta"] as const;

const EMPTY_META: PublicClassMeta = {
  hasUploadPassword: false,
  hasDownloadPassword: false,
  groupsBySubject: {},
  chapterGroups: {},
  sheetGroups: {},
  pendingCount: 0,
};

function isPublicClassMeta(value: unknown): value is PublicClassMeta {
  return Boolean(
    value &&
      typeof value === "object" &&
      !Array.isArray(value) &&
      "groupsBySubject" in value &&
      "chapterGroups" in value &&
      "sheetGroups" in value,
  );
}

export function useClassMeta() {
  const query = useQuery({
    queryKey: CLASS_META_QUERY_KEY,
    queryFn: async () => {
      try {
        return await getClassMeta();
      } catch {
        return EMPTY_META;
      }
    },
    staleTime: 60 * 1000,
  });

  return {
    ...query,
    meta: isPublicClassMeta(query.data) ? query.data : EMPTY_META,
  };
}

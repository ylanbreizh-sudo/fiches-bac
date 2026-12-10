export type OrderedChapter = { id: string; position: number; created_at: string };

export function sortChapters<T extends OrderedChapter>(chapters: readonly T[]): T[] {
  return [...chapters].sort((a, b) => a.position - b.position || a.created_at.localeCompare(b.created_at) || a.id.localeCompare(b.id));
}

export function moveChapter<T extends { id: string }>(chapters: readonly T[], id: string, direction: -1 | 1): T[] {
  const result = [...chapters];
  const index = result.findIndex((chapter) => chapter.id === id);
  const target = index + direction;
  const current = result[index];
  const neighbor = result[target];
  if (!current || !neighbor || index < 0) return result;
  result[index] = neighbor;
  result[target] = current;
  return result;
}

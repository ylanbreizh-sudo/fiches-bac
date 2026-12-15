import { useCallback, useEffect, useState } from "react";

export type StudyStatus = "none" | "todo" | "learning" | "mastered";

export const PROGRESS_STORAGE_KEY = "fiches_bac_progress_v1";
const PROGRESS_EVENT = "fiches-progress-change";

const ORDER: StudyStatus[] = ["none", "todo", "learning", "mastered"];

export function nextStudyStatus(current: StudyStatus): StudyStatus {
  const idx = ORDER.indexOf(current);
  return ORDER[(idx + 1) % ORDER.length] ?? "none";
}

export function readProgressMap(): Record<string, StudyStatus> {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(PROGRESS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {};
    const result: Record<string, StudyStatus> = {};
    for (const [key, value] of Object.entries(parsed)) {
      if (value === "todo" || value === "learning" || value === "mastered") {
        result[key] = value;
      }
    }
    return result;
  } catch {
    return {};
  }
}

function writeProgressMap(map: Record<string, StudyStatus>) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(PROGRESS_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage quota / private mode failures
  }
  window.dispatchEvent(new CustomEvent(PROGRESS_EVENT, { detail: map }));
}

export function chapterProgressKey(chapterId: string) {
  return `chapter:${chapterId}`;
}

export function sheetProgressKey(sheetId: string) {
  return `sheet:${sheetId}`;
}

export function summarizeProgress(map: Record<string, StudyStatus>, keys: string[]) {
  let mastered = 0;
  let learning = 0;
  let todo = 0;
  for (const key of keys) {
    const status = map[key] ?? "none";
    if (status === "mastered") mastered++;
    else if (status === "learning") learning++;
    else if (status === "todo") todo++;
  }
  return {
    total: keys.length,
    mastered,
    learning,
    todo,
    tracked: mastered + learning + todo,
  };
}

export function useStudyProgress() {
  const [map, setMap] = useState<Record<string, StudyStatus>>({});

  useEffect(() => {
    setMap(readProgressMap());
    const onChange = (event: Event) => {
      const next = (event as CustomEvent<Record<string, StudyStatus>>).detail ?? readProgressMap();
      setMap(next);
    };
    const onStorage = (event: StorageEvent) => {
      if (event.key === PROGRESS_STORAGE_KEY) setMap(readProgressMap());
    };
    window.addEventListener(PROGRESS_EVENT, onChange);
    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener(PROGRESS_EVENT, onChange);
      window.removeEventListener("storage", onStorage);
    };
  }, []);

  const getStatus = useCallback((key: string): StudyStatus => map[key] ?? "none", [map]);

  const setStatus = useCallback((key: string, status: StudyStatus) => {
    const next = { ...readProgressMap() };
    if (status === "none") delete next[key];
    else next[key] = status;
    writeProgressMap(next);
    setMap(next);
  }, []);

  const cycleStatus = useCallback((key: string) => {
    const current = readProgressMap()[key] ?? "none";
    const next = nextStudyStatus(current);
    const updated = { ...readProgressMap() };
    if (next === "none") delete updated[key];
    else updated[key] = next;
    writeProgressMap(updated);
    setMap(updated);
    return next;
  }, []);

  return { map, getStatus, setStatus, cycleStatus };
}

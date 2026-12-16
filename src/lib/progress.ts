import { useCallback, useEffect, useState } from "react";

export type StudyStatus = "none" | "exam" | "todo" | "learning" | "mastered";

export const PROGRESS_STORAGE_KEY = "fiches_bac_progress_v1";
const PROGRESS_EVENT = "fiches-progress-change";

const ORDER: StudyStatus[] = ["none", "exam", "todo", "learning", "mastered"];

let memoryFallback: Record<string, StudyStatus> = {};

export function nextStudyStatus(current: StudyStatus): StudyStatus {
  const idx = ORDER.indexOf(current);
  return ORDER[(idx + 1) % ORDER.length] ?? "none";
}

export function isPriorityStudyStatus(status: StudyStatus): status is "exam" | "todo" | "learning" {
  return status === "exam" || status === "todo" || status === "learning";
}

export function studyStatusPriority(status: StudyStatus): number {
  switch (status) {
    case "exam":
      return 0;
    case "todo":
      return 1;
    case "learning":
      return 2;
    case "none":
      return 3;
    case "mastered":
      return 4;
  }
}

export function readProgressMap(): Record<string, StudyStatus> {
  if (typeof window === "undefined") return { ...memoryFallback };
  try {
    const storage = window.localStorage;
    if (!storage || typeof storage.getItem !== "function") return { ...memoryFallback };
    const raw = storage.getItem(PROGRESS_STORAGE_KEY);
    if (!raw) return { ...memoryFallback };
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return { ...memoryFallback };
    const result: Record<string, StudyStatus> = {};
    for (const [key, value] of Object.entries(parsed)) {
      if (value === "exam" || value === "todo" || value === "learning" || value === "mastered") {
        result[key] = value;
      }
    }
    memoryFallback = result;
    return result;
  } catch {
    return { ...memoryFallback };
  }
}

function writeProgressMap(map: Record<string, StudyStatus>) {
  memoryFallback = { ...map };
  if (typeof window === "undefined") return;
  try {
    if (window.localStorage && typeof window.localStorage.setItem === "function") {
      window.localStorage.setItem(PROGRESS_STORAGE_KEY, JSON.stringify(map));
    }
  } catch {
    // Ignore storage quota / private mode failures
  }
  window.dispatchEvent(new CustomEvent(PROGRESS_EVENT, { detail: memoryFallback }));
}

export function subjectProgressKey(subjectId: string) {
  return `subject:${subjectId}`;
}

export function chapterProgressKey(chapterId: string) {
  return `chapter:${chapterId}`;
}

export function sheetProgressKey(sheetId: string) {
  return `sheet:${sheetId}`;
}

export function summarizeProgress(map: Record<string, StudyStatus>, keys: string[]) {
  let exam = 0;
  let mastered = 0;
  let learning = 0;
  let todo = 0;
  for (const key of keys) {
    const status = map[key] ?? "none";
    if (status === "exam") exam++;
    else if (status === "mastered") mastered++;
    else if (status === "learning") learning++;
    else if (status === "todo") todo++;
  }
  return {
    total: keys.length,
    exam,
    mastered,
    learning,
    todo,
    tracked: exam + mastered + learning + todo,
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

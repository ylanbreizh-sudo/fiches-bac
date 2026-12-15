import { useCallback, useEffect, useState } from "react";
import type { PasswordScope } from "@/lib/class-schema";

const STORAGE_KEYS: Record<PasswordScope, string> = {
  upload: "fiches_bac_1b_upload_token",
  download: "fiches_bac_1b_download_token",
};
const DEFAULT_TTL_MS: Record<PasswordScope, number> = {
  download: 5 * 60 * 1000,
  upload: 30 * 60 * 1000,
};
const ACCESS_EVENT = "fiches-class-access-change";

type StoredTokenEntry = {
  token: string;
  expiresAt: number;
};

function readStoredEntry(scope: PasswordScope): StoredTokenEntry | null {
  if (typeof window === "undefined") return null;
  try {
    // Clean up any legacy persistent entries so access always resets on browser restart
    window.localStorage.removeItem(STORAGE_KEYS[scope]);
  } catch {
    // Ignore storage access errors
  }
  try {
    const raw = window.sessionStorage.getItem(STORAGE_KEYS[scope]);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredTokenEntry>;
    if (typeof parsed.token !== "string" || typeof parsed.expiresAt !== "number") {
      window.sessionStorage.removeItem(STORAGE_KEYS[scope]);
      return null;
    }
    if (Date.now() >= parsed.expiresAt) {
      window.sessionStorage.removeItem(STORAGE_KEYS[scope]);
      return null;
    }
    return { token: parsed.token, expiresAt: parsed.expiresAt };
  } catch {
    return null;
  }
}

export function getClassToken(scope: PasswordScope): string | null {
  return readStoredEntry(scope)?.token ?? null;
}

export function setClassToken(scope: PasswordScope, token: string | null, ttlMs?: number) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(STORAGE_KEYS[scope]);
  } catch {
    // Ignore storage issues
  }
  try {
    if (token) {
      const entry: StoredTokenEntry = {
        token,
        expiresAt: Date.now() + (ttlMs ?? DEFAULT_TTL_MS[scope]),
      };
      window.sessionStorage.setItem(STORAGE_KEYS[scope], JSON.stringify(entry));
    } else {
      window.sessionStorage.removeItem(STORAGE_KEYS[scope]);
    }
  } catch {
    // Ignore storage issues
  }
  window.dispatchEvent(new CustomEvent(ACCESS_EVENT));
}

export function useClassAccess() {
  const [uploadEntry, setUploadEntry] = useState<StoredTokenEntry | null>(null);
  const [downloadEntry, setDownloadEntry] = useState<StoredTokenEntry | null>(null);

  const sync = useCallback(() => {
    setUploadEntry(readStoredEntry("upload"));
    setDownloadEntry(readStoredEntry("download"));
  }, []);

  useEffect(() => {
    sync();
    window.addEventListener(ACCESS_EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(ACCESS_EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, [sync]);

  // Silently re-lock once the 5-minute (or upload) window expires, with no visible countdown
  useEffect(() => {
    const timers: number[] = [];
    for (const entry of [uploadEntry, downloadEntry]) {
      if (!entry) continue;
      const remaining = entry.expiresAt - Date.now();
      if (remaining <= 0) {
        sync();
        continue;
      }
      timers.push(window.setTimeout(sync, remaining + 50));
    }
    return () => {
      for (const id of timers) window.clearTimeout(id);
    };
  }, [uploadEntry, downloadEntry, sync]);

  return {
    uploadToken: uploadEntry?.token ?? null,
    downloadToken: downloadEntry?.token ?? null,
    hasUploadAccess: Boolean(uploadEntry?.token),
    hasDownloadAccess: Boolean(downloadEntry?.token),
    saveToken: setClassToken,
    clearToken: (scope: PasswordScope) => setClassToken(scope, null),
  };
}

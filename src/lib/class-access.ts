import { useCallback, useEffect, useState } from "react";
import type { PasswordScope } from "@/lib/class-schema";

const STORAGE_KEYS: Record<PasswordScope, string> = {
  upload: "fiches_bac_1b_upload_token",
  download: "fiches_bac_1b_download_token",
};
const UPLOAD_TTL_MS = 30 * 60 * 1000;
const ACCESS_EVENT = "fiches-class-access-change";

type StoredTokenEntry = {
  token: string;
  expiresAt: number;
};

function readStoredEntry(scope: PasswordScope): StoredTokenEntry | null {
  if (typeof window === "undefined") return null;
  try {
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
        expiresAt: Date.now() + (ttlMs ?? UPLOAD_TTL_MS),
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

  const sync = useCallback(() => {
    setUploadEntry(readStoredEntry("upload"));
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

  useEffect(() => {
    if (!uploadEntry) return;
    const remaining = uploadEntry.expiresAt - Date.now();
    if (remaining <= 0) {
      sync();
      return;
    }
    const id = window.setTimeout(sync, remaining + 50);
    return () => window.clearTimeout(id);
  }, [uploadEntry, sync]);

  return {
    uploadToken: uploadEntry?.token ?? null,
    hasUploadAccess: Boolean(uploadEntry?.token),
    saveToken: setClassToken,
    clearToken: (scope: PasswordScope) => setClassToken(scope, null),
  };
}

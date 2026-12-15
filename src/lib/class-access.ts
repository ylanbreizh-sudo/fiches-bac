import { useCallback, useEffect, useState } from "react";
import type { PasswordScope } from "@/lib/class-schema";

const STORAGE_KEYS: Record<PasswordScope, string> = {
  upload: "fiches_bac_1b_upload_token",
  download: "fiches_bac_1b_download_token",
};
const ACCESS_EVENT = "fiches-class-access-change";

export function getClassToken(scope: PasswordScope): string | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage.getItem(STORAGE_KEYS[scope]) || null;
  } catch {
    return null;
  }
}

export function setClassToken(scope: PasswordScope, token: string | null) {
  if (typeof window === "undefined") return;
  try {
    if (token) window.localStorage.setItem(STORAGE_KEYS[scope], token);
    else window.localStorage.removeItem(STORAGE_KEYS[scope]);
  } catch {
    // Ignore storage issues
  }
  window.dispatchEvent(new CustomEvent(ACCESS_EVENT));
}

export function useClassAccess() {
  const [uploadToken, setUploadTokenState] = useState<string | null>(null);
  const [downloadToken, setDownloadTokenState] = useState<string | null>(null);

  const sync = useCallback(() => {
    setUploadTokenState(getClassToken("upload"));
    setDownloadTokenState(getClassToken("download"));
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

  return {
    uploadToken,
    downloadToken,
    hasUploadAccess: Boolean(uploadToken),
    hasDownloadAccess: Boolean(downloadToken),
    saveToken: setClassToken,
    clearToken: (scope: PasswordScope) => setClassToken(scope, null),
  };
}

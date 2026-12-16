import { createHash, createHmac, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { getRequest } from "@tanstack/react-start/server";
import type { Database } from "@/integrations/supabase/types";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import {
  classConfigSchema,
  type ClassConfig,
  type PasswordScope,
  type PublicClassMeta,
} from "@/lib/class-schema";

const CONFIG_BUCKET = "fiches";
const CONFIG_PATH = "_system/class-config-v1.json";
export const DOWNLOAD_TOKEN_TTL_MS = 5 * 60 * 1000;
export const UPLOAD_TOKEN_TTL_MS = 30 * 60 * 1000;
const UPLOAD_PROOF_TTL_MS = 10 * 60 * 1000;

export function tokenTtlForScope(scope: PasswordScope): number {
  return scope === "download" ? DOWNLOAD_TOKEN_TTL_MS : UPLOAD_TOKEN_TTL_MS;
}

export function emptyClassConfig(): ClassConfig {
  return {
    version: 1,
    uploadPasswordHash: null,
    downloadPasswordHash: null,
    groupsBySubject: {},
    chapterGroups: {},
    sheetGroups: {},
    pendingSuggestions: [],
  };
}

export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString("hex");
  const derived = scryptSync(password, salt, 32).toString("hex");
  return `scrypt:${salt}:${derived}`;
}

export function verifyPasswordHash(password: string, stored: string): boolean {
  const parts = stored.split(":");
  if (parts.length !== 3 || parts[0] !== "scrypt") return false;
  const [, salt, expectedHex] = parts;
  if (!salt || !expectedHex) return false;
  const actual = scryptSync(password, salt, 32);
  const expected = Buffer.from(expectedHex, "hex");
  if (actual.length !== expected.length) return false;
  return timingSafeEqual(actual, expected);
}

function signingSecret(): Buffer {
  const seed = process.env["CLASS_ACCESS_SECRET"] || process.env["SUPABASE_SERVICE_ROLE_KEY"] || "dev-class-secret";
  return createHash("sha256").update(`${seed}:fiches-bac-1b-v1`).digest();
}

function signPayload(payload: object): string {
  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const sig = createHmac("sha256", signingSecret()).update(encoded).digest("base64url");
  return `${encoded}.${sig}`;
}

function verifySignedPayload<T>(token: string): T | null {
  const dot = token.indexOf(".");
  if (dot <= 0) return null;
  const encoded = token.slice(0, dot);
  const sig = token.slice(dot + 1);
  if (!encoded || !sig) return null;
  const expected = createHmac("sha256", signingSecret()).update(encoded).digest("base64url");
  const actualBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expected);
  if (actualBuf.length !== expectedBuf.length || !timingSafeEqual(actualBuf, expectedBuf)) {
    return null;
  }
  try {
    return JSON.parse(Buffer.from(encoded, "base64url").toString("utf8")) as T;
  } catch {
    return null;
  }
}

function envPasswordForScope(scope: PasswordScope): string | null {
  const value = scope === "upload"
    ? process.env["CLASS_UPLOAD_PASSWORD"]
    : process.env["CLASS_DOWNLOAD_PASSWORD"];
  return value && value.trim().length > 0 ? value.trim() : null;
}

export function isPasswordConfigured(config: ClassConfig, scope: PasswordScope): boolean {
  const storedHash = scope === "upload" ? config.uploadPasswordHash : config.downloadPasswordHash;
  return Boolean(storedHash || envPasswordForScope(scope));
}

function scopeFingerprint(config: ClassConfig, scope: PasswordScope): string {
  const storedHash = scope === "upload" ? config.uploadPasswordHash : config.downloadPasswordHash;
  if (storedHash) {
    return createHash("sha256").update(storedHash).digest("hex").slice(0, 16);
  }
  const envPass = envPasswordForScope(scope);
  if (envPass) {
    return createHash("sha256").update(`env:${envPass}`).digest("hex").slice(0, 16);
  }
  return "none";
}

export function verifyClassPassword(config: ClassConfig, scope: PasswordScope, candidate: string): boolean {
  const trimmed = candidate.trim();
  if (!trimmed) return false;
  const storedHash = scope === "upload" ? config.uploadPasswordHash : config.downloadPasswordHash;
  if (storedHash) {
    return verifyPasswordHash(trimmed, storedHash);
  }
  const envPass = envPasswordForScope(scope);
  if (!envPass) return false;
  const a = Buffer.from(trimmed);
  const b = Buffer.from(envPass);
  return a.length === b.length && timingSafeEqual(a, b);
}

export function issueScopeToken(config: ClassConfig, scope: PasswordScope): string {
  return signPayload({
    scope,
    v: scopeFingerprint(config, scope),
    exp: Date.now() + tokenTtlForScope(scope),
  });
}

export function verifyScopeToken(config: ClassConfig, scope: PasswordScope, token?: string | null): boolean {
  if (!token || !isPasswordConfigured(config, scope)) return false;
  const parsed = verifySignedPayload<{ scope?: string; v?: string; exp?: number }>(token);
  if (!parsed) return false;
  if (parsed.scope !== scope) return false;
  if (typeof parsed.exp !== "number" || parsed.exp < Date.now()) return false;
  return parsed.v === scopeFingerprint(config, scope);
}

export function issueUploadProof(input: {
  kind: "chapter" | "subject";
  parentId: string;
  path: string;
  contentType: string;
}): string {
  return signPayload({
    ...input,
    exp: Date.now() + UPLOAD_PROOF_TTL_MS,
  });
}

export function verifyUploadProof(
  proof: string,
  expected: { kind: "chapter" | "subject"; parentId: string; path: string; contentType: string },
): boolean {
  const parsed = verifySignedPayload<{
    kind?: string;
    parentId?: string;
    path?: string;
    contentType?: string;
    exp?: number;
  }>(proof);
  if (!parsed) return false;
  if (typeof parsed.exp !== "number" || parsed.exp < Date.now()) return false;
  return (
    parsed.kind === expected.kind &&
    parsed.parentId === expected.parentId &&
    parsed.path === expected.path &&
    parsed.contentType === expected.contentType
  );
}

export async function loadClassConfig(): Promise<ClassConfig> {
  const { data, error } = await supabaseAdmin.storage.from(CONFIG_BUCKET).download(CONFIG_PATH);
  if (error || !data) {
    return emptyClassConfig();
  }
  try {
    const text = await data.text();
    const raw = JSON.parse(text) as unknown;
    return classConfigSchema.parse(raw);
  } catch {
    return emptyClassConfig();
  }
}

export async function saveClassConfig(config: ClassConfig): Promise<void> {
  const payload = JSON.stringify(classConfigSchema.parse(config));
  const bytes = new TextEncoder().encode(payload);
  const { error } = await supabaseAdmin.storage.from(CONFIG_BUCKET).upload(CONFIG_PATH, bytes, {
    contentType: "application/json",
    upsert: true,
    cacheControl: "0",
  });
  if (error) {
    throw new Error("Impossible d’enregistrer la configuration de la classe.");
  }
}

export function toPublicClassMeta(config: ClassConfig): PublicClassMeta {
  return {
    hasUploadPassword: isPasswordConfigured(config, "upload"),
    hasDownloadPassword: isPasswordConfigured(config, "download"),
    groupsBySubject: config.groupsBySubject,
    chapterGroups: config.chapterGroups,
    sheetGroups: config.sheetGroups,
    pendingCount: config.pendingSuggestions.length,
  };
}

export async function isRequestAdmin(): Promise<boolean> {
  try {
    const request = getRequest();
    const authHeader = request?.headers?.get("authorization");
    if (!authHeader || !authHeader.startsWith("Bearer ")) return false;
    const token = authHeader.slice("Bearer ".length).trim();
    if (!token || token.split(".").length !== 3) return false;

    const url = process.env["SUPABASE_URL"];
    const key = process.env["SUPABASE_PUBLISHABLE_KEY"];
    if (!url || !key) return false;

    const client = createClient<Database>(url, key, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: {
        fetch: (input, init) => {
          const headers = new Headers(init?.headers);
          if (key.startsWith("sb_") && headers.get("Authorization") === `Bearer ${key}`) {
            headers.delete("Authorization");
          }
          headers.set("apikey", key);
          return fetch(input, { ...init, headers });
        },
        headers: { Authorization: `Bearer ${token}` },
      },
    });

    const { data, error } = await client.auth.getClaims(token);
    const userId = !error && data?.claims?.sub ? String(data.claims.sub) : null;
    if (!userId) return false;

    const { data: roles } = await supabaseAdmin
      .from("user_roles")
      .select("role")
      .eq("user_id", userId)
      .eq("role", "admin");
    return (roles?.length ?? 0) > 0;
  } catch {
    return false;
  }
}

import { z } from "zod";

export const passwordScopeSchema = z.enum(["upload", "download"]);
export type PasswordScope = z.infer<typeof passwordScopeSchema>;

export const sheetKindSchema = z.enum(["chapter", "subject"]);
export type SheetKind = z.infer<typeof sheetKindSchema>;

export const groupItemSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1).max(60),
  createdAt: z.string(),
});
export type GroupItem = z.infer<typeof groupItemSchema>;

export const pendingSuggestionSchema = z.object({
  id: z.string().min(1),
  kind: sheetKindSchema,
  parentId: z.string().uuid(),
  subjectId: z.string().uuid(),
  title: z.string().min(1).max(160),
  filePath: z.string().min(1),
  fileType: z.string().min(1).max(120),
  groupId: z.string().nullable().default(null),
  authorNote: z.string().max(160).default(""),
  createdAt: z.string(),
});
export type PendingSuggestion = z.infer<typeof pendingSuggestionSchema>;

export const classConfigSchema = z.object({
  version: z.literal(1).default(1),
  uploadPasswordHash: z.string().nullable().default(null),
  downloadPasswordHash: z.string().nullable().default(null),
  groupsBySubject: z.record(z.string(), z.array(groupItemSchema)).default({}),
  chapterGroups: z.record(z.string(), z.string()).default({}),
  sheetGroups: z.record(z.string(), z.string()).default({}),
  pendingSuggestions: z.array(pendingSuggestionSchema).default([]),
});
export type ClassConfig = z.infer<typeof classConfigSchema>;

export const publicClassMetaSchema = z.object({
  hasUploadPassword: z.boolean(),
  hasDownloadPassword: z.boolean(),
  groupsBySubject: z.record(z.string(), z.array(groupItemSchema)),
  chapterGroups: z.record(z.string(), z.string()),
  sheetGroups: z.record(z.string(), z.string()),
  pendingCount: z.number().int().nonnegative().default(0),
});
export type PublicClassMeta = z.infer<typeof publicClassMetaSchema>;

export const ACCEPTED_FILE_EXTENSIONS = [
  ".pdf",
  ".png",
  ".jpg",
  ".jpeg",
  ".webp",
  ".gif",
  ".avif",
  ".doc",
  ".docx",
  ".ppt",
  ".pptx",
  ".mp3",
] as const;

export const FILE_INPUT_ACCEPT = "application/pdf,image/*,.doc,.docx,.ppt,.pptx,audio/mpeg,audio/mp3,.mp3";

export function isAudioSheet(fileType: string | null | undefined, filePath?: string | null): boolean {
  if (fileType && (fileType.startsWith("audio/") || fileType === "audio/mpeg" || fileType === "audio/mp3")) {
    return true;
  }
  return Boolean(filePath && filePath.toLowerCase().endsWith(".mp3"));
}

export function isPdfSheet(fileType: string | null | undefined, filePath?: string | null): boolean {
  if (fileType === "application/pdf") return true;
  return Boolean(filePath && filePath.toLowerCase().endsWith(".pdf"));
}

export function isImageSheet(fileType: string | null | undefined, filePath?: string | null): boolean {
  if (fileType?.startsWith("image/")) return true;
  return Boolean(filePath && /\.(png|jpe?g|webp|gif|avif)$/i.test(filePath));
}

export function normalizeUploadedFileType(fileName: string, rawType?: string | null): string {
  const lower = fileName.toLowerCase();
  if (lower.endsWith(".mp3")) return "audio/mpeg";
  if (lower.endsWith(".pdf")) return "application/pdf";
  if (rawType && rawType.trim().length > 0) return rawType.trim();
  if (lower.endsWith(".png")) return "image/png";
  if (lower.endsWith(".jpg") || lower.endsWith(".jpeg")) return "image/jpeg";
  if (lower.endsWith(".webp")) return "image/webp";
  if (lower.endsWith(".gif")) return "image/gif";
  if (lower.endsWith(".docx")) return "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
  if (lower.endsWith(".doc")) return "application/msword";
  if (lower.endsWith(".pptx")) return "application/vnd.openxmlformats-officedocument.presentationml.presentation";
  if (lower.endsWith(".ppt")) return "application/vnd.ms-powerpoint";
  return "application/octet-stream";
}

export function isAllowedUploadFile(fileName: string, rawType?: string | null): boolean {
  const lower = fileName.toLowerCase();
  if (ACCEPTED_FILE_EXTENSIONS.some((ext) => lower.endsWith(ext))) return true;
  if (rawType && (rawType === "application/pdf" || rawType.startsWith("image/") || rawType === "audio/mpeg" || rawType === "audio/mp3")) {
    return true;
  }
  return false;
}

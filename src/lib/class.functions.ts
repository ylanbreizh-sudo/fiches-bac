import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import {
  isAllowedUploadFile,
  normalizeUploadedFileType,
  passwordScopeSchema,
  sheetKindSchema,
} from "@/lib/class-schema";
import { downloadName } from "@/lib/file-download";

const BUCKET = "fiches";

export const getClassMeta = createServerFn({ method: "GET" }).handler(async () => {
  const { loadClassConfig, toPublicClassMeta } = await import("@/lib/class-config.server");
  const config = await loadClassConfig();
  return toPublicClassMeta(config);
});

export const verifyClassPasswordFn = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) =>
    z.object({
      scope: passwordScopeSchema,
      password: z.string().min(1, "Entre un mot de passe.").max(128),
    }).parse(input),
  )
  .handler(async ({ data }) => {
    const {
      isPasswordConfigured,
      issueScopeToken,
      loadClassConfig,
      tokenTtlForScope,
      verifyClassPassword,
    } = await import("@/lib/class-config.server");
    const config = await loadClassConfig();
    if (!isPasswordConfigured(config, data.scope)) {
      throw new Error(
        data.scope === "upload"
          ? "Le mot de passe de dépôt 1B n’est pas encore configuré par l’administrateur."
          : "Le mot de passe de téléchargement 1B n’est pas encore configuré par l’administrateur.",
      );
    }
    if (!verifyClassPassword(config, data.scope, data.password)) {
      throw new Error("Mot de passe incorrect.");
    }
    return { token: issueScopeToken(config, data.scope), expiresInMs: tokenTtlForScope(data.scope) };
  });

export const setClassPasswordsFn = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) =>
    z.object({
      uploadPassword: z.string().max(128).optional(),
      downloadPassword: z.string().max(128).optional(),
    }).parse(input),
  )
  .handler(async ({ data }) => {
    const {
      hashPassword,
      isRequestAdmin,
      loadClassConfig,
      saveClassConfig,
      toPublicClassMeta,
    } = await import("@/lib/class-config.server");
    if (!(await isRequestAdmin())) {
      throw new Error("Action réservée à l’administrateur.");
    }
    const config = await loadClassConfig();
    const uploadNext = data.uploadPassword?.trim();
    const downloadNext = data.downloadPassword?.trim();
    if (!uploadNext && !downloadNext) {
      throw new Error("Renseigne au moins un mot de passe à modifier.");
    }
    if (uploadNext) {
      if (uploadNext.length < 2) throw new Error("Le mot de passe de dépôt doit contenir au moins 2 caractères.");
      config.uploadPasswordHash = hashPassword(uploadNext);
    }
    if (downloadNext) {
      if (downloadNext.length < 2) throw new Error("Le mot de passe de téléchargement doit contenir au moins 2 caractères.");
      config.downloadPasswordHash = hashPassword(downloadNext);
    }
    await saveClassConfig(config);
    return toPublicClassMeta(config);
  });

export const getProtectedDownloadUrlFn = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) =>
    z.object({
      sheetId: z.string().uuid(),
      kind: sheetKindSchema,
      downloadToken: z.string().optional(),
    }).parse(input),
  )
  .handler(async ({ data }) => {
    const { isRequestAdmin, loadClassConfig, verifyScopeToken } = await import("@/lib/class-config.server");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const [admin, config] = await Promise.all([isRequestAdmin(), loadClassConfig()]);
    if (!admin && !verifyScopeToken(config, "download", data.downloadToken)) {
      throw new Error("MOT_DE_PASSE_REQUIS");
    }
    const table = data.kind === "subject" ? "subject_sheets" : "sheets";
    const { data: sheet, error } = await supabaseAdmin
      .from(table)
      .select("id,title,file_path")
      .eq("id", data.sheetId)
      .single();
    if (error || !sheet) {
      throw new Error("Cette fiche n’est plus disponible.");
    }
    const { data: signed, error: signError } = await supabaseAdmin.storage
      .from(BUCKET)
      .createSignedUrl(sheet.file_path, 300, {
        download: downloadName(sheet.title, sheet.file_path),
      });
    if (signError || !signed?.signedUrl) {
      throw new Error("Téléchargement momentanément indisponible.");
    }
    return { url: signed.signedUrl };
  });

export const prepareClassUploadFn = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) =>
    z.object({
      kind: sheetKindSchema,
      parentId: z.string().uuid(),
      fileName: z.string().min(1).max(200),
      fileType: z.string().max(120).optional(),
      uploadToken: z.string().optional(),
    }).parse(input),
  )
  .handler(async ({ data }) => {
    const {
      isRequestAdmin,
      issueUploadProof,
      loadClassConfig,
      verifyScopeToken,
    } = await import("@/lib/class-config.server");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const [admin, config] = await Promise.all([isRequestAdmin(), loadClassConfig()]);
    if (!admin && !verifyScopeToken(config, "upload", data.uploadToken)) {
      throw new Error("MOT_DE_PASSE_REQUIS");
    }
    if (!isAllowedUploadFile(data.fileName, data.fileType)) {
      throw new Error("Format non autorisé. Formats acceptés : PDF, images, MP3, Word et PowerPoint.");
    }
    const parentTable = data.kind === "subject" ? "subjects" : "chapters";
    const { data: parent, error: parentError } = await supabaseAdmin
      .from(parentTable)
      .select("id")
      .eq("id", data.parentId)
      .maybeSingle();
    if (parentError || !parent) {
      throw new Error("Destination introuvable.");
    }
    const contentType = normalizeUploadedFileType(data.fileName, data.fileType);
    const safeName = data.fileName.replace(/[^\w.-]/g, "_");
    const path = `${data.kind}/${data.parentId}/${crypto.randomUUID()}-${safeName}`;
    const { data: signed, error: signError } = await supabaseAdmin.storage
      .from(BUCKET)
      .createSignedUploadUrl(path);
    if (signError || !signed?.token) {
      throw new Error("Préparation de l’envoi impossible.");
    }
    return {
      path,
      storageToken: signed.token,
      contentType,
      uploadProof: issueUploadProof({
        kind: data.kind,
        parentId: data.parentId,
        path,
        contentType,
      }),
    };
  });

export const finalizeClassUploadFn = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) =>
    z.object({
      kind: sheetKindSchema,
      parentId: z.string().uuid(),
      title: z.string().min(1).max(160),
      path: z.string().min(1),
      contentType: z.string().min(1).max(120),
      groupId: z.string().nullable().optional(),
      uploadProof: z.string().min(1),
      uploadToken: z.string().optional(),
    }).parse(input),
  )
  .handler(async ({ data }) => {
    const {
      isRequestAdmin,
      loadClassConfig,
      saveClassConfig,
      verifyScopeToken,
      verifyUploadProof,
    } = await import("@/lib/class-config.server");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const [admin, config] = await Promise.all([isRequestAdmin(), loadClassConfig()]);
    if (!admin && !verifyScopeToken(config, "upload", data.uploadToken)) {
      throw new Error("MOT_DE_PASSE_REQUIS");
    }
    if (
      !verifyUploadProof(data.uploadProof, {
        kind: data.kind,
        parentId: data.parentId,
        path: data.path,
        contentType: data.contentType,
      })
    ) {
      throw new Error("Preuve d’envoi invalide ou expirée.");
    }

    let subjectId = data.parentId;
    if (data.kind === "chapter") {
      const { data: chapter } = await supabaseAdmin
        .from("chapters")
        .select("subject_id")
        .eq("id", data.parentId)
        .single();
      if (!chapter) throw new Error("Chapitre introuvable.");
      subjectId = chapter.subject_id;
    }

    const insertResult = data.kind === "subject"
      ? await supabaseAdmin
          .from("subject_sheets")
          .insert({
            subject_id: data.parentId,
            title: data.title.trim(),
            file_path: data.path,
            file_type: data.contentType,
          })
          .select("id")
          .single()
      : await supabaseAdmin
          .from("sheets")
          .insert({
            chapter_id: data.parentId,
            title: data.title.trim(),
            file_path: data.path,
            file_type: data.contentType,
          })
          .select("id")
          .single();

    if (insertResult.error || !insertResult.data) {
      await supabaseAdmin.storage.from(BUCKET).remove([data.path]);
      throw new Error("Enregistrement de la fiche impossible.");
    }

    const validGroup =
      data.groupId &&
      (config.groupsBySubject[subjectId] ?? []).some((group) => group.id === data.groupId)
        ? data.groupId
        : null;

    if (validGroup) {
      config.sheetGroups[insertResult.data.id] = validGroup;
      await saveClassConfig(config);
    }

    return { id: insertResult.data.id, groupId: validGroup };
  });

export const createSubjectGroupFn = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) =>
    z.object({
      subjectId: z.string().uuid(),
      name: z.string().trim().min(1, "Entre un nom de groupe.").max(60, "60 caractères maximum."),
      uploadToken: z.string().optional(),
    }).parse(input),
  )
  .handler(async ({ data }) => {
    const {
      isRequestAdmin,
      loadClassConfig,
      saveClassConfig,
      toPublicClassMeta,
      verifyScopeToken,
    } = await import("@/lib/class-config.server");
    const [admin, config] = await Promise.all([isRequestAdmin(), loadClassConfig()]);
    if (!admin && !verifyScopeToken(config, "upload", data.uploadToken)) {
      throw new Error("MOT_DE_PASSE_REQUIS");
    }
    const existing = config.groupsBySubject[data.subjectId] ?? [];
    if (existing.some((g) => g.name.toLowerCase() === data.name.toLowerCase())) {
      throw new Error("Ce groupe existe déjà pour cette matière.");
    }
    const group = {
      id: crypto.randomUUID(),
      name: data.name,
      createdAt: new Date().toISOString(),
    };
    config.groupsBySubject[data.subjectId] = [...existing, group];
    await saveClassConfig(config);
    return { group, meta: toPublicClassMeta(config) };
  });

export const deleteSubjectGroupFn = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) =>
    z.object({
      subjectId: z.string().uuid(),
      groupId: z.string().min(1),
    }).parse(input),
  )
  .handler(async ({ data }) => {
    const {
      isRequestAdmin,
      loadClassConfig,
      saveClassConfig,
      toPublicClassMeta,
    } = await import("@/lib/class-config.server");
    if (!(await isRequestAdmin())) {
      throw new Error("Action réservée à l’administrateur.");
    }
    const config = await loadClassConfig();
    config.groupsBySubject[data.subjectId] = (config.groupsBySubject[data.subjectId] ?? []).filter(
      (g) => g.id !== data.groupId,
    );
    for (const [chapterId, groupId] of Object.entries(config.chapterGroups)) {
      if (groupId === data.groupId) delete config.chapterGroups[chapterId];
    }
    for (const [sheetId, groupId] of Object.entries(config.sheetGroups)) {
      if (groupId === data.groupId) delete config.sheetGroups[sheetId];
    }
    await saveClassConfig(config);
    return toPublicClassMeta(config);
  });

export const assignChapterGroupFn = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) =>
    z.object({
      subjectId: z.string().uuid(),
      chapterId: z.string().uuid(),
      groupId: z.string().nullable(),
    }).parse(input),
  )
  .handler(async ({ data }) => {
    const {
      isRequestAdmin,
      loadClassConfig,
      saveClassConfig,
      toPublicClassMeta,
    } = await import("@/lib/class-config.server");
    if (!(await isRequestAdmin())) {
      throw new Error("Action réservée à l’administrateur.");
    }
    const config = await loadClassConfig();
    if (!data.groupId) {
      delete config.chapterGroups[data.chapterId];
    } else {
      const exists = (config.groupsBySubject[data.subjectId] ?? []).some((g) => g.id === data.groupId);
      if (!exists) throw new Error("Ce groupe n’existe pas encore. Crée-le d’abord.");
      config.chapterGroups[data.chapterId] = data.groupId;
    }
    await saveClassConfig(config);
    return toPublicClassMeta(config);
  });

export const assignSheetGroupFn = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) =>
    z.object({
      subjectId: z.string().uuid(),
      sheetId: z.string().uuid(),
      groupId: z.string().nullable(),
    }).parse(input),
  )
  .handler(async ({ data }) => {
    const {
      isRequestAdmin,
      loadClassConfig,
      saveClassConfig,
      toPublicClassMeta,
    } = await import("@/lib/class-config.server");
    if (!(await isRequestAdmin())) {
      throw new Error("Action réservée à l’administrateur.");
    }
    const config = await loadClassConfig();
    if (!data.groupId) {
      delete config.sheetGroups[data.sheetId];
    } else {
      const exists = (config.groupsBySubject[data.subjectId] ?? []).some((g) => g.id === data.groupId);
      if (!exists) throw new Error("Ce groupe n’existe pas encore. Crée-le d’abord.");
      config.sheetGroups[data.sheetId] = data.groupId;
    }
    await saveClassConfig(config);
    return toPublicClassMeta(config);
  });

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
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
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
    const path = `_pending/${data.kind}/${data.parentId}/${crypto.randomUUID()}-${safeName}`;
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
      authorNote: z.string().max(160).optional(),
      uploadProof: z.string().min(1),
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

    const validGroup =
      data.groupId &&
      (config.groupsBySubject[subjectId] ?? []).some((group) => group.id === data.groupId)
        ? data.groupId
        : null;

    const suggestion = {
      id: crypto.randomUUID(),
      kind: data.kind,
      parentId: data.parentId,
      subjectId,
      title: data.title.trim(),
      filePath: data.path,
      fileType: data.contentType,
      groupId: validGroup,
      authorNote: (data.authorNote ?? "").trim(),
      createdAt: new Date().toISOString(),
    };

    config.pendingSuggestions = [suggestion, ...config.pendingSuggestions];
    await saveClassConfig(config);

    return { id: suggestion.id, pending: true, meta: toPublicClassMeta(config) };
  });

export const listPendingSuggestionsFn = createServerFn({ method: "GET" }).handler(async () => {
  const { isRequestAdmin, loadClassConfig } = await import("@/lib/class-config.server");
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  if (!(await isRequestAdmin())) {
    throw new Error("Action réservée à l’administrateur.");
  }
  const config = await loadClassConfig();
  if (config.pendingSuggestions.length === 0) return [];

  const [subjectsRes, chaptersRes] = await Promise.all([
    supabaseAdmin.from("subjects").select("id,name"),
    supabaseAdmin.from("chapters").select("id,name,subject_id"),
  ]);
  const subjectNameById = new Map((subjectsRes.data ?? []).map((s) => [s.id, s.name]));
  const chapterNameById = new Map((chaptersRes.data ?? []).map((c) => [c.id, c.name]));

  const items = await Promise.all(
    config.pendingSuggestions.map(async (item) => {
      const bucket = supabaseAdmin.storage.from(BUCKET);
      const [previewRes, downloadRes] = await Promise.all([
        bucket.createSignedUrl(item.filePath, 3600),
        bucket.createSignedUrl(item.filePath, 3600, {
          download: downloadName(item.title, item.filePath),
        }),
      ]);
      const groupName = item.groupId
        ? (config.groupsBySubject[item.subjectId] ?? []).find((g) => g.id === item.groupId)?.name ?? null
        : null;
      return {
        ...item,
        subjectName: subjectNameById.get(item.subjectId) ?? "Matière",
        chapterName: item.kind === "chapter" ? (chapterNameById.get(item.parentId) ?? "Chapitre") : null,
        groupName,
        previewUrl: previewRes.data?.signedUrl ?? null,
        downloadUrl: downloadRes.data?.signedUrl ?? null,
      };
    }),
  );

  return items;
});

export const approveSuggestionFn = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) =>
    z.object({
      suggestionId: z.string().min(1),
    }).parse(input),
  )
  .handler(async ({ data }) => {
    const {
      isRequestAdmin,
      loadClassConfig,
      saveClassConfig,
      toPublicClassMeta,
    } = await import("@/lib/class-config.server");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    if (!(await isRequestAdmin())) {
      throw new Error("Action réservée à l’administrateur.");
    }
    const config = await loadClassConfig();
    const suggestion = config.pendingSuggestions.find((s) => s.id === data.suggestionId);
    if (!suggestion) {
      throw new Error("Cette suggestion n’existe plus.");
    }

    const insertResult =
      suggestion.kind === "subject"
        ? await supabaseAdmin
            .from("subject_sheets")
            .insert({
              subject_id: suggestion.parentId,
              title: suggestion.title,
              file_path: suggestion.filePath,
              file_type: suggestion.fileType,
            })
            .select("id")
            .single()
        : await supabaseAdmin
            .from("sheets")
            .insert({
              chapter_id: suggestion.parentId,
              title: suggestion.title,
              file_path: suggestion.filePath,
              file_type: suggestion.fileType,
            })
            .select("id")
            .single();

    if (insertResult.error || !insertResult.data) {
      throw new Error("Impossible de publier cette fiche.");
    }

    if (
      suggestion.groupId &&
      (config.groupsBySubject[suggestion.subjectId] ?? []).some((g) => g.id === suggestion.groupId)
    ) {
      config.sheetGroups[insertResult.data.id] = suggestion.groupId;
    }

    config.pendingSuggestions = config.pendingSuggestions.filter((s) => s.id !== data.suggestionId);
    await saveClassConfig(config);

    return { sheetId: insertResult.data.id, meta: toPublicClassMeta(config) };
  });

export const rejectSuggestionFn = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) =>
    z.object({
      suggestionId: z.string().min(1),
    }).parse(input),
  )
  .handler(async ({ data }) => {
    const {
      isRequestAdmin,
      loadClassConfig,
      saveClassConfig,
      toPublicClassMeta,
    } = await import("@/lib/class-config.server");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    if (!(await isRequestAdmin())) {
      throw new Error("Action réservée à l’administrateur.");
    }
    const config = await loadClassConfig();
    const suggestion = config.pendingSuggestions.find((s) => s.id === data.suggestionId);
    if (!suggestion) {
      throw new Error("Cette suggestion n’existe plus.");
    }

    await supabaseAdmin.storage.from(BUCKET).remove([suggestion.filePath]);
    config.pendingSuggestions = config.pendingSuggestions.filter((s) => s.id !== data.suggestionId);
    await saveClassConfig(config);

    return { meta: toPublicClassMeta(config) };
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

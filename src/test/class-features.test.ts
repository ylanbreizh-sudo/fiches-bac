import { describe, expect, it } from "vitest";
import {
  DOWNLOAD_TOKEN_TTL_MS,
  emptyClassConfig,
  hashPassword,
  issueScopeToken,
  issueUploadProof,
  tokenTtlForScope,
  verifyClassPassword,
  verifyPasswordHash,
  verifyScopeToken,
  verifyUploadProof,
} from "@/lib/class-config.server";
import {
  isAllowedUploadFile,
  isAudioSheet,
  normalizeUploadedFileType,
} from "@/lib/class-schema";
import { nextStudyStatus, summarizeProgress } from "@/lib/progress";

describe("Class 1B password security", () => {
  it("hashes and verifies separate upload and download passwords", () => {
    const config = emptyClassConfig();
    config.uploadPasswordHash = hashPassword("depot-1B-2026");
    config.downloadPasswordHash = hashPassword("telecharger-1B");

    expect(verifyPasswordHash("depot-1B-2026", config.uploadPasswordHash)).toBe(true);
    expect(verifyPasswordHash("wrong", config.uploadPasswordHash)).toBe(false);

    expect(verifyClassPassword(config, "upload", "depot-1B-2026")).toBe(true);
    expect(verifyClassPassword(config, "upload", "telecharger-1B")).toBe(false);
    expect(verifyClassPassword(config, "download", "telecharger-1B")).toBe(true);
    expect(verifyClassPassword(config, "download", "depot-1B-2026")).toBe(false);
  });

  it("isolates upload and download tokens and invalidates them on password rotation", () => {
    const config = emptyClassConfig();
    config.uploadPasswordHash = hashPassword("pass-up-1");
    config.downloadPasswordHash = hashPassword("pass-dl-1");

    const uploadToken = issueScopeToken(config, "upload");
    const downloadToken = issueScopeToken(config, "download");

    expect(verifyScopeToken(config, "upload", uploadToken)).toBe(true);
    expect(verifyScopeToken(config, "download", uploadToken)).toBe(false);
    expect(verifyScopeToken(config, "download", downloadToken)).toBe(true);
    expect(verifyScopeToken(config, "upload", downloadToken)).toBe(false);

    // Rotate upload password: old upload token must stop working immediately, download stays valid
    config.uploadPasswordHash = hashPassword("pass-up-2");
    expect(verifyScopeToken(config, "upload", uploadToken)).toBe(false);
    expect(verifyScopeToken(config, "download", downloadToken)).toBe(true);
  });

  it("supports short 2-character passwords and 5-minute download access window", () => {
    const config = emptyClassConfig();
    config.uploadPasswordHash = hashPassword("1B");
    config.downloadPasswordHash = hashPassword("42");

    expect(verifyClassPassword(config, "upload", "1B")).toBe(true);
    expect(verifyClassPassword(config, "download", "42")).toBe(true);
    expect(DOWNLOAD_TOKEN_TTL_MS).toBe(5 * 60 * 1000);
    expect(tokenTtlForScope("download")).toBe(5 * 60 * 1000);
  });

  it("rejects tampered upload proofs", () => {
    const proof = issueUploadProof({
      kind: "chapter",
      parentId: "chap-1",
      path: "chapter/chap-1/abc-audio.mp3",
      contentType: "audio/mpeg",
    });

    expect(
      verifyUploadProof(proof, {
        kind: "chapter",
        parentId: "chap-1",
        path: "chapter/chap-1/abc-audio.mp3",
        contentType: "audio/mpeg",
      }),
    ).toBe(true);

    expect(
      verifyUploadProof(proof, {
        kind: "chapter",
        parentId: "chap-1",
        path: "chapter/chap-1/other.mp3",
        contentType: "audio/mpeg",
      }),
    ).toBe(false);
  });
});

describe("MP3 file support and personal study progress", () => {
  it("accepts and normalizes mp3 files even when browser MIME type is empty", () => {
    expect(isAllowedUploadFile("oral-francais.mp3", "")).toBe(true);
    expect(normalizeUploadedFileType("oral-francais.mp3", "")).toBe("audio/mpeg");
    expect(isAudioSheet("audio/mpeg", "chapter/1/oral.mp3")).toBe(true);
    expect(isAudioSheet(null, "chapter/1/oral.mp3")).toBe(true);
    expect(isAllowedUploadFile("malware.exe", "application/octet-stream")).toBe(false);
  });

  it("cycles personal study statuses including alerte evaluation and summarizes progress", () => {
    expect(nextStudyStatus("none")).toBe("exam");
    expect(nextStudyStatus("exam")).toBe("todo");
    expect(nextStudyStatus("todo")).toBe("learning");
    expect(nextStudyStatus("learning")).toBe("mastered");
    expect(nextStudyStatus("mastered")).toBe("none");

    const summary = summarizeProgress(
      { "chapter:1": "mastered", "chapter:2": "learning", "chapter:3": "todo", "chapter:4": "exam" },
      ["chapter:1", "chapter:2", "chapter:3", "chapter:4", "chapter:5"],
    );
    expect(summary).toEqual({ total: 5, exam: 1, mastered: 1, learning: 1, todo: 1, tracked: 4 });
  });
});

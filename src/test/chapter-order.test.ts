import { describe, expect, it } from "vitest";
import { moveChapter, sortChapters } from "@/lib/chapter-order";

const chapters = [
  { id: "a", position: 0, created_at: "2026-12-01" },
  { id: "b", position: 0, created_at: "2026-12-02" },
  { id: "c", position: 1, created_at: "2026-12-03" },
];

describe("Chapter order", () => {
  it("moves a chapter up without changing the other chapters", () => {
    expect(moveChapter(chapters, "c", -1).map((c) => c.id)).toEqual(["a", "c", "b"]);
    expect(chapters.map((c) => c.id)).toEqual(["a", "b", "c"]);
  });
  it("moves a chapter down", () => {
    expect(moveChapter(chapters, "a", 1).map((c) => c.id)).toEqual(["b", "a", "c"]);
  });
  it("does not move beyond either end or move an unknown chapter", () => {
    expect(moveChapter(chapters, "a", -1)).toEqual(chapters);
    expect(moveChapter(chapters, "c", 1)).toEqual(chapters);
    expect(moveChapter(chapters, "missing", 1)).toEqual(chapters);
  });
  it("displays saved positions before creation dates", () => {
    expect(sortChapters([{ ...chapters[0], id: "a", created_at: "2026-12-01", position: 2 }, chapters[1], chapters[2]].filter((c) => c !== undefined)).map((c) => c.id)).toEqual(["b", "c", "a"]);
  });
});
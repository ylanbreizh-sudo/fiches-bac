import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi, beforeEach } from "vitest";
import { SheetList } from "@/components/SheetList";
import { ThemeToggle } from "@/components/ThemeToggle";
import { PasswordInput } from "@/components/PasswordInput";

const mocks = vi.hoisted(() => ({
  createSignedUrl: vi.fn().mockResolvedValue({ data: { signedUrl: "https://example.test/audio.mp3" }, error: null }),
  getProtectedDownloadUrlFn: vi.fn().mockRejectedValue(new Error("MOT_DE_PASSE_REQUIS")),
}));

vi.mock("@tanstack/react-router", () => ({
  Link: ({ children, ...props }: { children: React.ReactNode }) => <a {...props}>{children}</a>,
}));

vi.mock("@tanstack/react-query", () => ({
  useQuery: ({ queryKey }: { queryKey: unknown[] }) => {
    if (queryKey[0] === "class-meta") {
      return {
        data: {
          hasUploadPassword: true,
          hasDownloadPassword: true,
          groupsBySubject: {
            "sub-1": [{ id: "grp-1", name: "Groupe Maths 1", createdAt: "2026-12-15T00:00:00Z" }],
          },
          chapterGroups: {},
          sheetGroups: { "sheet-mp3": "grp-1" },
        },
        isPending: false,
        isError: false,
      };
    }
    return {
      data: [
        {
          id: "sheet-mp3",
          title: "Cours Suites Audio",
          file_path: "chapter/chap-1/cours.mp3",
          file_type: "audio/mpeg",
          created_at: "2026-12-15T10:00:00Z",
        },
      ],
      isPending: false,
      isError: false,
    };
  },
  useQueryClient: () => ({ invalidateQueries: vi.fn(), setQueryData: vi.fn() }),
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: vi.fn(),
    storage: {
      from: () => ({
        createSignedUrl: mocks.createSignedUrl,
        upload: vi.fn(),
        remove: vi.fn(),
      }),
    },
  },
}));

vi.mock("@/lib/class.functions", () => ({
  getClassMeta: vi.fn(),
  getProtectedDownloadUrlFn: mocks.getProtectedDownloadUrlFn,
  prepareClassUploadFn: vi.fn(),
  finalizeClassUploadFn: vi.fn(),
  assignSheetGroupFn: vi.fn(),
  verifyClassPasswordFn: vi.fn(),
}));

vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() } }));

describe("SheetList lazy load, MP3 player, 1B password gate, and ThemeToggle", () => {
  beforeEach(() => {
    mocks.createSignedUrl.mockClear();
    mocks.getProtectedDownloadUrlFn.mockClear();
    document.documentElement.classList.remove("dark");
  });

  it("does not load previews by default and loads MP3 player with speed controls on click", async () => {
    render(<SheetList kind="chapter" parentId="chap-1" subjectId="sub-1" isAdmin={false} />);

    // Not loaded eagerly
    expect(mocks.createSignedUrl).not.toHaveBeenCalled();
    expect(screen.queryByLabelText("Audio : Cours Suites Audio")).not.toBeInTheDocument();
    expect(screen.getByText("Groupe Maths 1")).toBeInTheDocument();

    // Visual load button is present
    const loadBtn = screen.getByRole("button", { name: /Charger l’audio/i });
    fireEvent.click(loadBtn);

    await waitFor(() => expect(mocks.createSignedUrl).toHaveBeenCalledWith("chapter/chap-1/cours.mp3", 3600));
    expect(await screen.findByLabelText("Audio : Cours Suites Audio")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "×1.5" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "×2" })).toBeInTheDocument();
  });

  it("prompts for 1B download password and shows 1B upload lock for non-admins", async () => {
    render(<SheetList kind="chapter" parentId="chap-1" subjectId="sub-1" isAdmin={false} />);

    expect(screen.getByRole("button", { name: /Déposer une fiche/i })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Télécharger/i }));
    expect(await screen.findByText(/Mot de passe de téléchargement — 1B/i)).toBeInTheDocument();
  });

  it("toggles dark and light mode from the bottom-left ThemeToggle", () => {
    render(<ThemeToggle />);
    const toggle = screen.getByRole("button", { name: /Passer en fond noir/i });
    fireEvent.click(toggle);
    expect(document.documentElement.classList.contains("dark")).toBe(true);
    expect(screen.getByRole("button", { name: /Passer en fond blanc/i })).toBeInTheDocument();
  });

  it("toggles password visibility with the eye button", () => {
    render(<PasswordInput placeholder="Mot de passe de la 1B" />);
    const input = screen.getByPlaceholderText("Mot de passe de la 1B");
    expect(input).toHaveAttribute("type", "password");

    const eyeBtn = screen.getByRole("button", { name: /Afficher le mot de passe/i });
    fireEvent.click(eyeBtn);
    expect(input).toHaveAttribute("type", "text");

    fireEvent.click(screen.getByRole("button", { name: /Masquer le mot de passe/i }));
    expect(input).toHaveAttribute("type", "password");
  });
});

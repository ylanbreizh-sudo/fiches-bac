import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi, beforeEach } from "vitest";
import { SheetList } from "@/components/SheetList";
import { PasswordInput } from "@/components/PasswordInput";
import { ProgressBadge } from "@/components/ProgressBadge";
import { applySystemTheme } from "@/lib/theme";

const mocks = vi.hoisted(() => ({
  createSignedUrl: vi.fn().mockResolvedValue({ data: { signedUrl: "https://example.test/audio.mp3" }, error: null }),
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
          hasDownloadPassword: false,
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
  prepareClassUploadFn: vi.fn(),
  finalizeClassUploadFn: vi.fn(),
  assignSheetGroupFn: vi.fn(),
  verifyClassPasswordFn: vi.fn(),
}));

vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() } }));

describe("SheetList lazy load, MP3 player, free download, upload password gate, and ProgressBadge", () => {
  beforeEach(() => {
    mocks.createSignedUrl.mockClear();
    document.documentElement.classList.remove("dark");
  });

  it("does not load previews by default and loads MP3 player with speed controls on click", async () => {
    render(<SheetList kind="chapter" parentId="chap-1" subjectId="sub-1" isAdmin={false} />);

    expect(mocks.createSignedUrl).not.toHaveBeenCalled();
    expect(screen.queryByLabelText("Audio : Cours Suites Audio")).not.toBeInTheDocument();
    expect(screen.getAllByText("Groupe Maths 1").length).toBeGreaterThanOrEqual(1);

    const loadBtn = screen.getByRole("button", { name: /Charger l’audio/i });
    fireEvent.click(loadBtn);

    await waitFor(() => expect(mocks.createSignedUrl).toHaveBeenCalledWith("chapter/chap-1/cours.mp3", 3600));
    expect(await screen.findByLabelText("Audio : Cours Suites Audio")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "×1.5" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "×2" })).toBeInTheDocument();
  });

  it("downloads and suggests sheets directly without password while requiring first name", async () => {
    render(<SheetList kind="chapter" parentId="chap-1" subjectId="sub-1" isAdmin={false} />);

    expect(screen.getByPlaceholderText("Ton prénom *")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Suggérer une fiche/i })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Uploader une fiche/i })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Télécharger/i }));
    await waitFor(() =>
      expect(mocks.createSignedUrl).toHaveBeenCalledWith("chapter/chap-1/cours.mp3", 300, {
        download: "Cours Suites Audio.mp3",
      }),
    );
    expect(screen.queryByText(/Mot de passe/i)).not.toBeInTheDocument();
  });

  it("applies system dark/light theme cleanly", () => {
    applySystemTheme("dark");
    expect(document.documentElement.classList.contains("dark")).toBe(true);
    applySystemTheme("light");
    expect(document.documentElement.classList.contains("dark")).toBe(false);
  });

  it("cycles ProgressBadge through Alerte évaluation, À revoir, En cours, Maîtrisé", () => {
    render(<ProgressBadge itemKey="subject:maths" />);
    const btn = screen.getByRole("button", { name: /Suivi personnel : Suivi/i });
    fireEvent.click(btn);
    expect(screen.getByRole("button", { name: /Suivi personnel : Alerte évaluation/i })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Suivi personnel : Alerte évaluation/i }));
    expect(screen.getByRole("button", { name: /Suivi personnel : À revoir/i })).toBeInTheDocument();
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

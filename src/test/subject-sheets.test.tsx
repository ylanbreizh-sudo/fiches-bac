import { fireEvent, render, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { SheetList } from "@/components/SheetList";

const mocks = vi.hoisted(() => ({
  insert: vi.fn().mockResolvedValue({ error: null }),
  from: vi.fn(),
  upload: vi.fn().mockResolvedValue({ error: null }),
}));

vi.mock("@tanstack/react-query", () => ({
  useQuery: () => ({ data: [], isPending: false, isError: false }),
  useQueryClient: () => ({ invalidateQueries: vi.fn() }),
}));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: mocks.from,
    storage: { from: () => ({ upload: mocks.upload, remove: vi.fn() }) },
  },
}));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

describe("Subject sheets", () => {
  it("adds a file directly to the selected subject without requiring a chapter", async () => {
    mocks.from.mockReturnValue({ insert: mocks.insert });
    const { container } = render(<SheetList kind="subject" parentId="subject-123" isAdmin />);
    const input = container.querySelector('input[type="file"]');
    if (!input) throw new Error("Missing upload input");
    fireEvent.change(input, { target: { files: [new File(["revision"], "revision.pdf", { type: "application/pdf" })] } });
    await waitFor(() => expect(mocks.insert).toHaveBeenCalled());
    expect(mocks.from).toHaveBeenCalledWith("subject_sheets");
    expect(mocks.insert).toHaveBeenCalledWith({
      subject_id: "subject-123",
      title: "revision",
      file_type: "application/pdf",
      file_path: expect.stringMatching(/^subject\/subject-123\/.+-revision\.pdf$/),
    });
  });
});
import { beforeEach, describe, expect, it, vi } from "vitest";

const resolveStudentContextMock = vi.fn();
const redirectMock = vi.fn((path: string): never => {
  throw new Error(`REDIRECT:${path}`);
});

vi.mock("next/navigation", () => ({
  redirect: (path: string) => redirectMock(path),
}));

vi.mock("@/lib/supabase/server", () => ({
  isSupabaseConfigured: () => true,
  createSupabaseServerClient: vi.fn(),
  isLocalDemoAllowed: () => false,
}));

vi.mock("@/lib/supabase/student-auth", () => ({
  resolveStudentContext: () => resolveStudentContextMock(),
}));

import ProfilePage from "./page";

describe("健康檔案頁角色導向", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("將教練導向教練工作台", async () => {
    resolveStudentContextMock.mockResolvedValue({
      status: "forbidden",
      role: "trainer",
    });

    await expect(ProfilePage()).rejects.toThrow("REDIRECT:/trainer");
    expect(redirectMock).toHaveBeenCalledWith("/trainer");
  });

  it("將管理員導向資格審核", async () => {
    resolveStudentContextMock.mockResolvedValue({
      status: "forbidden",
      role: "admin",
    });

    await expect(ProfilePage()).rejects.toThrow("REDIRECT:/admin/reviews");
    expect(redirectMock).toHaveBeenCalledWith("/admin/reviews");
  });

  it("未指派角色仍顯示權限不足", async () => {
    resolveStudentContextMock.mockResolvedValue({
      status: "forbidden",
      role: null,
    });

    await expect(ProfilePage()).resolves.toBeDefined();
    expect(redirectMock).not.toHaveBeenCalled();
  });
});

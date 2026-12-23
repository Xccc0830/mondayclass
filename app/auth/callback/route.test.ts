import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const isSupabaseConfiguredMock = vi.fn<() => boolean>();
const createSupabaseServerClientMock = vi.fn();

vi.mock("@/lib/supabase/server", () => ({
  isSupabaseConfigured: () => isSupabaseConfiguredMock(),
  createSupabaseServerClient: () => createSupabaseServerClientMock(),
}));

import { GET } from "@/app/auth/callback/route";

describe("GET /auth/callback", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    isSupabaseConfiguredMock.mockReturnValue(true);
  });

  it("未設定 Supabase 時導回 supabase-not-configured", async () => {
    isSupabaseConfiguredMock.mockReturnValue(false);

    const response = await GET(
      new NextRequest("http://localhost:3000/auth/callback?code=valid-code"),
    );

    expect(response.status).toBe(307);
    expect(response.headers.get("location")).toBe(
      "http://localhost:3000/login?message=supabase-not-configured",
    );
    expect(createSupabaseServerClientMock).not.toHaveBeenCalled();
  });

  it("使用者取消 Google 授權（error=access_denied）時導回 google-auth-cancelled", async () => {
    const response = await GET(
      new NextRequest(
        "http://localhost:3000/auth/callback?error=access_denied&error_description=User+cancelled",
      ),
    );

    expect(response.status).toBe(307);
    expect(response.headers.get("location")).toBe(
      "http://localhost:3000/login?message=google-auth-cancelled",
    );
    expect(createSupabaseServerClientMock).not.toHaveBeenCalled();
  });

  it("OAuth 回傳其他錯誤時導回 auth-failed", async () => {
    const response = await GET(
      new NextRequest("http://localhost:3000/auth/callback?error=server_error"),
    );

    expect(response.status).toBe(307);
    expect(response.headers.get("location")).toBe(
      "http://localhost:3000/login?message=auth-failed",
    );
    expect(createSupabaseServerClientMock).not.toHaveBeenCalled();
  });

  it("缺少授權碼 code 時導回 auth-failed", async () => {
    const response = await GET(
      new NextRequest("http://localhost:3000/auth/callback"),
    );

    expect(response.status).toBe(307);
    expect(response.headers.get("location")).toBe(
      "http://localhost:3000/login?message=auth-failed",
    );
    expect(createSupabaseServerClientMock).not.toHaveBeenCalled();
  });

  it("exchangeCodeForSession 失敗時導回 auth-failed", async () => {
    const exchangeCodeForSessionMock = vi.fn().mockResolvedValue({
      error: new Error("invalid code"),
    });
    createSupabaseServerClientMock.mockResolvedValue({
      auth: { exchangeCodeForSession: exchangeCodeForSessionMock },
    });

    const response = await GET(
      new NextRequest("http://localhost:3000/auth/callback?code=expired-code"),
    );

    expect(exchangeCodeForSessionMock).toHaveBeenCalledWith("expired-code");
    expect(response.status).toBe(307);
    expect(response.headers.get("location")).toBe(
      "http://localhost:3000/login?message=auth-failed",
    );
  });

  it("有效 code 交換工作階段成功時導向 /profile", async () => {
    const exchangeCodeForSessionMock = vi.fn().mockResolvedValue({
      error: null,
    });
    createSupabaseServerClientMock.mockResolvedValue({
      auth: { exchangeCodeForSession: exchangeCodeForSessionMock },
    });

    const response = await GET(
      new NextRequest("http://localhost:3000/auth/callback?code=google-oauth-code"),
    );

    expect(exchangeCodeForSessionMock).toHaveBeenCalledWith("google-oauth-code");
    expect(response.status).toBe(307);
    expect(response.headers.get("location")).toBe("http://localhost:3000/profile");
  });

  it("驗證 next 參數：接受安全的站內相對路徑，拒絕外部網址與雙斜線路徑", async () => {
    const exchangeCodeForSessionMock = vi.fn().mockResolvedValue({
      error: null,
    });
    createSupabaseServerClientMock.mockResolvedValue({
      auth: { exchangeCodeForSession: exchangeCodeForSessionMock },
    });

    const validNext = await GET(
      new NextRequest(
        "http://localhost:3000/auth/callback?code=ok&next=%2Fprofile%3Ftab%3Dgoals",
      ),
    );
    expect(validNext.headers.get("location")).toBe(
      "http://localhost:3000/profile?tab=goals",
    );

    const externalNext = await GET(
      new NextRequest(
        "http://localhost:3000/auth/callback?code=ok&next=https%3A%2F%2Fevil.example.com",
      ),
    );
    expect(externalNext.headers.get("location")).toBe(
      "http://localhost:3000/profile",
    );

    const protocolRelativeNext = await GET(
      new NextRequest(
        "http://localhost:3000/auth/callback?code=ok&next=%2F%2Fevil.example.com",
      ),
    );
    expect(protocolRelativeNext.headers.get("location")).toBe(
      "http://localhost:3000/profile",
    );

    const backslashNext = await GET(
      new NextRequest(
        "http://localhost:3000/auth/callback?code=ok&next=%2F%5Cevil.example.com",
      ),
    );
    expect(backslashNext.headers.get("location")).toBe(
      "http://localhost:3000/profile",
    );

    const controlCharNext = await GET(
      new NextRequest(
        "http://localhost:3000/auth/callback?code=ok&next=%2Fprofile%0D%0AHeader%3A1",
      ),
    );
    expect(controlCharNext.headers.get("location")).toBe(
      "http://localhost:3000/profile",
    );
  });

  it("正式環境支援逗號分隔的多層反向代理標頭", async () => {
    const exchangeCodeForSessionMock = vi.fn().mockResolvedValue({
      error: null,
    });
    createSupabaseServerClientMock.mockResolvedValue({
      auth: { exchangeCodeForSession: exchangeCodeForSessionMock },
    });

    const response = await GET(
      new NextRequest("http://127.0.0.1:3000/auth/callback?code=ok", {
        headers: {
          "x-forwarded-host": "app.mondayclass.tw, internal.proxy",
          "x-forwarded-proto": "https, http",
        },
      }),
    );

    expect(response.status).toBe(307);
    expect(response.headers.get("location")).toBe(
      "https://app.mondayclass.tw/profile",
    );
  });
});

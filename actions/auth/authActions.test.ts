import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

class RedirectSignal extends Error {
  constructor(public readonly destination: string) {
    super(`REDIRECT:${destination}`);
  }
}

const redirectMock = vi.fn((destination: string): never => {
  throw new RedirectSignal(destination);
});
const headersMock = vi.fn<() => Promise<Headers>>();
const isSupabaseConfiguredMock = vi.fn<() => boolean>();
const createSupabaseServerClientMock = vi.fn();

vi.mock("next/navigation", () => ({
  redirect: (destination: string) => redirectMock(destination),
}));

vi.mock("next/headers", () => ({
  headers: () => headersMock(),
}));

vi.mock("@/lib/supabase/server", () => ({
  isSupabaseConfigured: () => isSupabaseConfiguredMock(),
  createSupabaseServerClient: () => createSupabaseServerClientMock(),
}));

import {
  signIn,
  signInWithGoogle,
  signOut,
  signUp,
} from "@/actions/auth/authActions";

async function expectRedirect(
  action: () => Promise<void>,
  expectedDestination: string,
): Promise<void> {
  await expect(action()).rejects.toMatchObject({
    destination: expectedDestination,
  });
}

describe("authActions", () => {
  const originalSiteUrl = process.env.NEXT_PUBLIC_SITE_URL;

  beforeEach(() => {
    vi.clearAllMocks();
    isSupabaseConfiguredMock.mockReturnValue(true);
    headersMock.mockResolvedValue(
      new Headers({ origin: "https://mondayclass.example.com" }),
    );
    delete process.env.NEXT_PUBLIC_SITE_URL;
  });

  afterEach(() => {
    if (originalSiteUrl === undefined) {
      delete process.env.NEXT_PUBLIC_SITE_URL;
    } else {
      process.env.NEXT_PUBLIC_SITE_URL = originalSiteUrl;
    }
  });

  describe("signInWithGoogle", () => {
    it("未設定 Supabase 時導回登入頁並提示設定錯誤", async () => {
      isSupabaseConfiguredMock.mockReturnValue(false);

      await expectRedirect(
        () => signInWithGoogle(),
        "/login?message=supabase-not-configured",
      );
      expect(createSupabaseServerClientMock).not.toHaveBeenCalled();
    });

    it("無法解析網站網址時導回登入頁並提示 site-not-configured", async () => {
      headersMock.mockResolvedValue(new Headers());

      await expectRedirect(
        () => signInWithGoogle(),
        "/login?message=site-not-configured",
      );
      expect(createSupabaseServerClientMock).not.toHaveBeenCalled();
    });

    it("Google OAuth 啟動成功時以正確 callback 與帳號選擇參數重導向至 Google 授權頁", async () => {
      const signInWithOAuthMock = vi.fn().mockResolvedValue({
        data: {
          url: "https://accounts.google.com/o/oauth2/v2/auth?client_id=test",
        },
        error: null,
      });
      createSupabaseServerClientMock.mockResolvedValue({
        auth: { signInWithOAuth: signInWithOAuthMock },
      });

      await expectRedirect(
        () => signInWithGoogle(),
        "https://accounts.google.com/o/oauth2/v2/auth?client_id=test",
      );

      expect(signInWithOAuthMock).toHaveBeenCalledWith({
        provider: "google",
        options: {
          redirectTo: "https://mondayclass.example.com/auth/callback",
          queryParams: {
            prompt: "select_account",
          },
        },
      });
    });

    it("缺少 origin 標頭時可回退使用 x-forwarded-host（含多層代理逗號清單）與 NEXT_PUBLIC_SITE_URL", async () => {
      headersMock.mockResolvedValue(
        new Headers({
          "x-forwarded-host": "preview.mondayclass.dev, internal.proxy",
          "x-forwarded-proto": "https, http",
        }),
      );
      const signInWithOAuthMock = vi.fn().mockResolvedValue({
        data: { url: "https://accounts.google.com/o/oauth2/v2/auth" },
        error: null,
      });
      createSupabaseServerClientMock.mockResolvedValue({
        auth: { signInWithOAuth: signInWithOAuthMock },
      });

      await expectRedirect(
        () => signInWithGoogle(),
        "https://accounts.google.com/o/oauth2/v2/auth",
      );
      expect(signInWithOAuthMock).toHaveBeenCalledWith({
        provider: "google",
        options: {
          redirectTo: "https://preview.mondayclass.dev/auth/callback",
          queryParams: { prompt: "select_account" },
        },
      });

      headersMock.mockResolvedValue(new Headers());
      process.env.NEXT_PUBLIC_SITE_URL = "http://localhost:3000";

      await expectRedirect(
        () => signInWithGoogle(),
        "https://accounts.google.com/o/oauth2/v2/auth",
      );
      expect(signInWithOAuthMock).toHaveBeenLastCalledWith({
        provider: "google",
        options: {
          redirectTo: "http://localhost:3000/auth/callback",
          queryParams: { prompt: "select_account" },
        },
      });
    });

    it("Supabase 回傳錯誤或缺少授權網址時導回 google-sign-in-failed", async () => {
      createSupabaseServerClientMock.mockResolvedValue({
        auth: {
          signInWithOAuth: vi.fn().mockResolvedValue({
            data: { url: null },
            error: new Error("provider disabled"),
          }),
        },
      });

      await expectRedirect(
        () => signInWithGoogle(),
        "/login?message=google-sign-in-failed",
      );
    });
  });

  describe("signIn / signUp / signOut", () => {
    it("電子郵件登入缺漏欄位時導回 missing", async () => {
      const formData = new FormData();
      formData.set("email", "");
      formData.set("password", "");

      await expectRedirect(() => signIn(formData), "/login?message=missing");
      expect(createSupabaseServerClientMock).not.toHaveBeenCalled();
    });

    it("電子郵件登入成功時導向 /profile", async () => {
      const signInWithPasswordMock = vi.fn().mockResolvedValue({ error: null });
      createSupabaseServerClientMock.mockResolvedValue({
        auth: { signInWithPassword: signInWithPasswordMock },
      });

      const formData = new FormData();
      formData.set("email", " student@example.com ");
      formData.set("password", "password123");

      await expectRedirect(() => signIn(formData), "/profile");
      expect(signInWithPasswordMock).toHaveBeenCalledWith({
        email: "student@example.com",
        password: "password123",
      });
    });

    it("註冊成功時帶入 /auth/callback 並導回 check-email", async () => {
      const signUpMock = vi.fn().mockResolvedValue({ error: null });
      createSupabaseServerClientMock.mockResolvedValue({
        auth: { signUp: signUpMock },
      });

      const formData = new FormData();
      formData.set("email", "new@example.com");
      formData.set("password", "password123");

      await expectRedirect(() => signUp(formData), "/login?message=check-email");
      expect(signUpMock).toHaveBeenCalledWith({
        email: "new@example.com",
        password: "password123",
        options: {
          emailRedirectTo: "https://mondayclass.example.com/auth/callback",
        },
      });
    });

    it("登出成功時呼叫 supabase.auth.signOut 並導回 signed-out", async () => {
      const signOutMock = vi.fn().mockResolvedValue({ error: null });
      createSupabaseServerClientMock.mockResolvedValue({
        auth: { signOut: signOutMock },
      });

      await expectRedirect(() => signOut(), "/login?message=signed-out");
      expect(signOutMock).toHaveBeenCalledTimes(1);
    });
  });
});

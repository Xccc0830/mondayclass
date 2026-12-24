import type { PostgrestError, SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it } from "vitest";
import { resolveStudentContext } from "@/lib/supabase/student-auth";
import type { Database } from "@/types/database.types";

interface MockProfileRow {
  role: "student" | "trainer" | "admin";
  email?: string | null;
  display_name?: string | null;
  avatar_url?: string | null;
  auth_provider?: string | null;
  google_linked?: boolean | null;
}

interface MockOptions {
  userId?: string | null;
  userEmail?: string | null;
  userMetadata?: Record<string, unknown>;
  appMetadata?: Record<string, unknown>;
  userError?: Error | null;
  profileRow?: MockProfileRow | null;
  profileError?: PostgrestError | null;
  fallbackProfileRow?: { role: "student" | "trainer" | "admin" } | null;
  fallbackProfileError?: PostgrestError | null;
}

function createMockSupabase(options: MockOptions): SupabaseClient<Database> {
  const client = {
    auth: {
      getUser: async () => ({
        data: {
          user: options.userId
            ? {
                id: options.userId,
                ...(options.userEmail !== undefined
                  ? { email: options.userEmail }
                  : {}),
                user_metadata: options.userMetadata ?? {},
                app_metadata: options.appMetadata ?? {},
              }
            : null,
        },
        error: options.userError ?? null,
      }),
    },
    from: () => ({
      select: (columns: string) => ({
        eq: () => ({
          maybeSingle: async () => {
            if (columns === "role" && (options.fallbackProfileRow !== undefined || options.fallbackProfileError !== undefined)) {
              return {
                data: options.fallbackProfileRow ?? null,
                error: options.fallbackProfileError ?? null,
              };
            }
            return {
              data: options.profileRow ?? null,
              error: options.profileError ?? null,
            };
          },
        }),
      }),
    }),
  };

  return client as unknown as SupabaseClient<Database>;
}

function createPostgrestError(code: string, message = "db error"): PostgrestError {
  return {
    code,
    message,
    details: "",
    hint: "",
    name: "PostgrestError",
    toJSON() {
      return { name: "PostgrestError", code, message, details: "", hint: "" };
    },
  };
}

describe("resolveStudentContext", () => {
  it("未登入或驗證失敗時回傳 unauthenticated", async () => {
    const noUser = await resolveStudentContext(createMockSupabase({ userId: null }));
    expect(noUser).toEqual({ status: "unauthenticated" });

    const withError = await resolveStudentContext(
      createMockSupabase({
        userId: "user-1",
        userError: new Error("invalid session"),
      }),
    );
    expect(withError).toEqual({ status: "unauthenticated" });
  });

  it("角色為 student 時回傳 authorized、帳號信箱與 Google OAuth 同步資料", async () => {
    const googleStudent = await resolveStudentContext(
      createMockSupabase({
        userId: "student-google",
        userEmail: "auth@gmail.com",
        profileRow: {
          role: "student",
          email: "profile@gmail.com",
          display_name: "王小明",
          avatar_url: "https://lh3.googleusercontent.com/a/student",
          auth_provider: "google",
          google_linked: true,
        },
      }),
    );

    expect(googleStudent).toEqual({
      status: "authorized",
      userId: "student-google",
      userEmail: "profile@gmail.com",
      displayName: "王小明",
      avatarUrl: "https://lh3.googleusercontent.com/a/student",
      isGoogleLinked: true,
    });

    const plainStudent = await resolveStudentContext(
      createMockSupabase({
        userId: "student-2",
        profileRow: { role: "student" },
      }),
    );

    expect(plainStudent).toEqual({
      status: "authorized",
      userId: "student-2",
      userEmail: null,
      displayName: null,
      avatarUrl: null,
      isGoogleLinked: false,
    });
  });

  it("當資料庫尚未套用 Google OAuth 擴充欄位遷移時自動回退查詢 role 並讀取 Auth metadata", async () => {
    const result = await resolveStudentContext(
      createMockSupabase({
        userId: "student-legacy-db",
        userEmail: "legacy@gmail.com",
        userMetadata: {
          name: "舊結構學員",
          picture: "https://lh3.googleusercontent.com/a/legacy",
        },
        appMetadata: {
          provider: "email",
          providers: ["email", "google"],
        },
        profileError: createPostgrestError(
          "42703",
          "column profiles.display_name does not exist",
        ),
        fallbackProfileRow: { role: "student" },
      }),
    );

    expect(result).toEqual({
      status: "authorized",
      userId: "student-legacy-db",
      userEmail: "legacy@gmail.com",
      displayName: "舊結構學員",
      avatarUrl: "https://lh3.googleusercontent.com/a/legacy",
      isGoogleLinked: true,
    });
  });

  it("過濾非 http(s) 的不安全頭像網址", async () => {
    const result = await resolveStudentContext(
      createMockSupabase({
        userId: "student-safe",
        userMetadata: {
          avatar_url: "javascript:alert(1)",
        },
        profileRow: {
          role: "student",
          avatar_url: "data:text/html,<script>alert(1)</script>",
          google_linked: true,
        },
      }),
    );

    expect(result).toEqual({
      status: "authorized",
      userId: "student-safe",
      userEmail: null,
      displayName: null,
      avatarUrl: null,
      isGoogleLinked: true,
    });
  });

  it("角色非 student 或缺少 profiles 紀錄時採預設拒絕（forbidden）", async () => {
    const trainer = await resolveStudentContext(
      createMockSupabase({
        userId: "trainer-1",
        profileRow: { role: "trainer" },
      }),
    );
    expect(trainer).toEqual({ status: "forbidden", role: "trainer" });

    const missingProfile = await resolveStudentContext(
      createMockSupabase({
        userId: "orphan-1",
        profileRow: null,
      }),
    );
    expect(missingProfile).toEqual({ status: "forbidden", role: null });
  });

  it("資料表尚未建立時回傳 schema_unavailable，其他錯誤回傳 error", async () => {
    const schemaError = createPostgrestError("42P01", "relation does not exist");
    const unavailable = await resolveStudentContext(
      createMockSupabase({
        userId: "student-1",
        profileError: schemaError,
      }),
    );
    expect(unavailable).toEqual({
      status: "schema_unavailable",
      error: schemaError,
    });

    const permissionError = createPostgrestError("42501", "permission denied");
    const failed = await resolveStudentContext(
      createMockSupabase({
        userId: "student-1",
        profileError: permissionError,
      }),
    );
    expect(failed).toEqual({ status: "error", error: permissionError });
  });
});

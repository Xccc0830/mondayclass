import type { PostgrestError, SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it } from "vitest";
import { resolveStudentContext } from "@/lib/supabase/student-auth";
import type { Database } from "@/types/database.types";

interface MockOptions {
  userId?: string | null;
  userEmail?: string | null;
  userError?: Error | null;
  profileRow?: { role: "student" | "trainer" | "admin" } | null;
  profileError?: PostgrestError | null;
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
              }
            : null,
        },
        error: options.userError ?? null,
      }),
    },
    from: () => ({
      select: () => ({
        eq: () => ({
          maybeSingle: async () => ({
            data: options.profileRow ?? null,
            error: options.profileError ?? null,
          }),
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

  it("角色為 student 時回傳 authorized、userId 與 userEmail", async () => {
    const withEmail = await resolveStudentContext(
      createMockSupabase({
        userId: "student-1",
        userEmail: "student@gmail.com",
        profileRow: { role: "student" },
      }),
    );

    expect(withEmail).toEqual({
      status: "authorized",
      userId: "student-1",
      userEmail: "student@gmail.com",
    });

    const withoutEmail = await resolveStudentContext(
      createMockSupabase({
        userId: "student-2",
        profileRow: { role: "student" },
      }),
    );

    expect(withoutEmail).toEqual({
      status: "authorized",
      userId: "student-2",
      userEmail: null,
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

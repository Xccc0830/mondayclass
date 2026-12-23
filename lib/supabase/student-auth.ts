import type { PostgrestError, SupabaseClient } from "@supabase/supabase-js";
import { isProfileSchemaUnavailable } from "@/lib/supabase/schema-status";
import type { Database } from "@/types/database.types";

export type AccountRole = Database["public"]["Tables"]["profiles"]["Row"]["role"];

export type StudentAuthResult =
  | { status: "authorized"; userId: string; userEmail: string | null }
  | { status: "unauthenticated" }
  | { status: "forbidden"; role: AccountRole | null }
  | { status: "schema_unavailable"; error: PostgrestError }
  | { status: "error"; error: PostgrestError };

export async function resolveStudentContext(
  supabase: SupabaseClient<Database>,
): Promise<StudentAuthResult> {
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    return { status: "unauthenticated" };
  }

  const { data: accountProfile, error: profileError } = await supabase
    .from("profiles")
    .select("role")
    .eq("user_id", user.id)
    .maybeSingle();

  if (profileError) {
    if (isProfileSchemaUnavailable(profileError)) {
      return { status: "schema_unavailable", error: profileError };
    }
    return { status: "error", error: profileError };
  }

  // 採預設拒絕（fail-closed）：缺少角色紀錄或角色非學員時皆拒絕存取
  if (!accountProfile || accountProfile.role !== "student") {
    return { status: "forbidden", role: accountProfile?.role ?? null };
  }

  return {
    status: "authorized",
    userId: user.id,
    userEmail: user.email ?? null,
  };
}

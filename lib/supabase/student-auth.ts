import type { PostgrestError, SupabaseClient, User } from "@supabase/supabase-js";
import { isProfileSchemaUnavailable } from "@/lib/supabase/schema-status";
import type { Database } from "@/types/database.types";

export type AccountRole = Database["public"]["Tables"]["profiles"]["Row"]["role"];

export type StudentAuthResult =
  | {
      status: "authorized";
      userId: string;
      userEmail: string | null;
      displayName: string | null;
      avatarUrl: string | null;
      isGoogleLinked: boolean;
    }
  | { status: "unauthenticated" }
  | { status: "forbidden"; role: AccountRole | null }
  | { status: "schema_unavailable"; error: PostgrestError }
  | { status: "error"; error: PostgrestError };

interface PartialAccountProfile {
  role?: AccountRole;
  email?: string | null;
  display_name?: string | null;
  avatar_url?: string | null;
  auth_provider?: string | null;
  google_linked?: boolean | null;
}

const optionalProfileColumnsPattern =
  /\b(?:email|display_name|avatar_url|auth_provider|google_linked)\b/i;

function isMissingOptionalProfileColumnError(error: PostgrestError): boolean {
  if (error.code === "42703") {
    return true;
  }
  return (
    error.code === "PGRST204" &&
    optionalProfileColumnsPattern.test(`${error.message} ${error.details}`)
  );
}

function normalizeNonEmptyString(value: unknown): string | null {
  if (typeof value !== "string") {
    return null;
  }
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function normalizeHttpUrl(value: unknown): string | null {
  const candidate = normalizeNonEmptyString(value);
  if (!candidate || !/^https?:\/\//i.test(candidate)) {
    return null;
  }
  return candidate;
}

function readMetadataRecord(value: unknown): Record<string, unknown> {
  if (typeof value === "object" && value !== null && !Array.isArray(value)) {
    return value as Record<string, unknown>;
  }
  return {};
}

function extractUserDisplayName(user: Partial<User>): string | null {
  const meta = readMetadataRecord(user.user_metadata);
  return (
    normalizeNonEmptyString(meta.full_name) ??
    normalizeNonEmptyString(meta.name)
  );
}

function extractUserAvatarUrl(user: Partial<User>): string | null {
  const meta = readMetadataRecord(user.user_metadata);
  return normalizeHttpUrl(meta.avatar_url) ?? normalizeHttpUrl(meta.picture);
}

function hasGoogleProviderInAuthUser(user: Partial<User>): boolean {
  const appMeta = readMetadataRecord(user.app_metadata);
  if (appMeta.provider === "google") {
    return true;
  }
  if (
    Array.isArray(appMeta.providers) &&
    appMeta.providers.some((provider) => provider === "google")
  ) {
    return true;
  }
  if (
    Array.isArray(user.identities) &&
    user.identities.some((identity) => identity?.provider === "google")
  ) {
    return true;
  }
  return false;
}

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

  let accountProfile: PartialAccountProfile | null = null;
  let profileError: PostgrestError | null = null;

  const fullQuery = await supabase
    .from("profiles")
    .select("role, email, display_name, avatar_url, auth_provider, google_linked")
    .eq("user_id", user.id)
    .maybeSingle();

  accountProfile = fullQuery.data;
  profileError = fullQuery.error;

  // 相容尚未套用 Google OAuth 擴充欄位遷移的既有資料庫，回退僅查詢 role
  if (profileError && isMissingOptionalProfileColumnError(profileError)) {
    const fallbackQuery = await supabase
      .from("profiles")
      .select("role")
      .eq("user_id", user.id)
      .maybeSingle();
    accountProfile = fallbackQuery.data;
    profileError = fallbackQuery.error;
  }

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

  const userEmail =
    normalizeNonEmptyString(accountProfile.email) ??
    normalizeNonEmptyString(user.email);
  const displayName =
    normalizeNonEmptyString(accountProfile.display_name) ??
    extractUserDisplayName(user);
  const avatarUrl =
    normalizeHttpUrl(accountProfile.avatar_url) ?? extractUserAvatarUrl(user);
  const isGoogleLinked =
    Boolean(accountProfile.google_linked) ||
    accountProfile.auth_provider === "google" ||
    hasGoogleProviderInAuthUser(user);

  return {
    status: "authorized",
    userId: user.id,
    userEmail,
    displayName,
    avatarUrl,
    isGoogleLinked,
  };
}

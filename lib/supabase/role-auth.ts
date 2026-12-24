import type { PostgrestError, SupabaseClient, User } from "@supabase/supabase-js";
import { isProfileSchemaUnavailable } from "@/lib/supabase/schema-status";
import type { Database } from "@/types/database.types";

export type AccountRole = Database["public"]["Tables"]["profiles"]["Row"]["role"];

export type RoleAuthResult =
  | {
      status: "authorized";
      userId: string;
      role: AccountRole;
      userEmail: string | null;
      displayName: string | null;
      avatarUrl: string | null;
      isGoogleLinked: boolean;
    }
  | { status: "unauthenticated" }
  | { status: "forbidden"; role: AccountRole | null }
  | { status: "schema_unavailable"; error: PostgrestError }
  | { status: "error"; error: PostgrestError };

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

export async function resolveRoleContext(
  supabase: SupabaseClient<Database>,
  allowedRoles?: AccountRole[],
): Promise<RoleAuthResult> {
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    return { status: "unauthenticated" };
  }

  const { data: accountProfile, error: profileError } = await supabase
    .from("profiles")
    .select("role, email, display_name, avatar_url, auth_provider, google_linked")
    .eq("user_id", user.id)
    .maybeSingle();

  if (profileError) {
    if (isProfileSchemaUnavailable(profileError)) {
      return { status: "schema_unavailable", error: profileError };
    }
    return { status: "error", error: profileError };
  }

  if (!accountProfile) {
    return { status: "forbidden", role: null };
  }

  if (allowedRoles && !allowedRoles.includes(accountProfile.role)) {
    return { status: "forbidden", role: accountProfile.role };
  }

  const meta = readMetadataRecord(user.user_metadata);
  return {
    status: "authorized",
    userId: user.id,
    role: accountProfile.role,
    userEmail:
      normalizeNonEmptyString(accountProfile.email) ??
      normalizeNonEmptyString(user.email),
    displayName:
      normalizeNonEmptyString(accountProfile.display_name) ??
      normalizeNonEmptyString(meta.full_name) ??
      normalizeNonEmptyString(meta.name),
    avatarUrl:
      normalizeHttpUrl(accountProfile.avatar_url) ??
      normalizeHttpUrl(meta.avatar_url) ??
      normalizeHttpUrl(meta.picture),
    isGoogleLinked:
      Boolean(accountProfile.google_linked) ||
      accountProfile.auth_provider === "google" ||
      hasGoogleProviderInAuthUser(user),
  };
}

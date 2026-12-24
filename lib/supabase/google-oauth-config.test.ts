import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const repoRoot = resolve(__dirname, "../..");

describe("Supabase Google OAuth 設定與資料庫遷移契約", () => {
  it("supabase/config.toml 啟用 Google OAuth 並透過 env() 注入憑證且包含 /auth/callback 白名單", () => {
    const configToml = readFileSync(
      resolve(repoRoot, "supabase/config.toml"),
      "utf8",
    );

    expect(configToml).toContain("[auth.external.google]");
    expect(configToml).toMatch(
      /\[auth\.external\.google\][\s\S]*?enabled\s*=\s*true/,
    );
    expect(configToml).toContain(
      'client_id = "env(SUPABASE_AUTH_EXTERNAL_GOOGLE_CLIENT_ID)"',
    );
    expect(configToml).toContain(
      'secret = "env(SUPABASE_AUTH_EXTERNAL_GOOGLE_CLIENT_SECRET)"',
    );
    expect(configToml).toContain("http://localhost:3000/auth/callback");
    expect(configToml).toContain("minimum_password_length = 8");
  });

  it("Google OAuth 同步遷移包含 INSERT/UPDATE triggers、URL 安全檢查且不覆寫既有角色", () => {
    const migrationSql = readFileSync(
      resolve(
        repoRoot,
        "supabase/migrations/202612230001_add_google_oauth_profile_sync.sql",
      ),
      "utf8",
    );

    expect(migrationSql).toContain("add column if not exists google_linked boolean");
    expect(migrationSql).toContain("add column if not exists display_name text");
    expect(migrationSql).toContain("add column if not exists avatar_url text");
    expect(migrationSql).toContain("profiles_avatar_url_http_check");
    expect(migrationSql).toContain("~* '^https?://'");
    expect(migrationSql).toContain(
      "auth_provider = coalesce(v_raw_provider, public.profiles.auth_provider)",
    );
    expect(migrationSql).toContain("create trigger create_profile_after_signup");
    expect(migrationSql).toContain(
      "create trigger sync_profile_after_auth_user_update",
    );
    expect(migrationSql).toContain("on conflict (user_id) do update");
    // 確保所有 on conflict do update 區塊皆不會覆寫既有 role（避免將教練或管理者降級為學員）
    const conflictClauses = migrationSql
      .split("on conflict (user_id) do update")
      .slice(1);
    expect(conflictClauses).toHaveLength(2);
    for (const clause of conflictClauses) {
      const updateBody = clause.split(";")[0] ?? "";
      expect(updateBody).not.toMatch(/\brole\s*=/);
    }
  });
});

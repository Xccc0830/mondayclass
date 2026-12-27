import Link from "next/link";
import { signOut } from "@/actions/auth/authActions";
import { PlatformNav } from "@/components/common/platform-nav";
import type { AccountRole } from "@/lib/supabase/role-auth";

const roleLabels: Record<AccountRole, string> = {
  student: "學員",
  trainer: "教練",
  admin: "系統管理者",
};

interface RoleGuardNoticeProps {
  currentPath: string;
  sectionLabel: string;
  title: string;
  status: "unauthenticated" | "forbidden" | "error";
  currentRole?: AccountRole | null;
  requiredRoleLabel: string;
}

export function RoleGuardNotice({
  currentPath,
  sectionLabel,
  title,
  status,
  currentRole,
  requiredRoleLabel,
}: RoleGuardNoticeProps) {
  return (
    <div>
      <PlatformNav currentPath={currentPath} />
      <header className="mb-8">
        <p className="text-sm font-semibold text-brand">{sectionLabel}</p>
        <h1 className="mt-1 text-3xl font-bold tracking-tight text-ink">
          {title}
        </h1>
      </header>

      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        {status === "unauthenticated" ? (
          <div className="space-y-4">
            <h2 className="text-lg font-bold text-ink">請先登入平台帳號</h2>
            <p className="text-sm text-muted">
              此頁面需要登入「{requiredRoleLabel}」帳號才能存取個人與平台資料。
            </p>
            <Link
              href={`/login?next=${encodeURIComponent(currentPath)}`}
              className="inline-flex rounded-lg bg-brand px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-teal-800"
            >
              前往登入
            </Link>
          </div>
        ) : status === "forbidden" ? (
          <div className="space-y-4">
            <h2 className="text-lg font-bold text-red-700">權限不足，無法存取</h2>
            <p className="text-sm text-muted">
              目前帳號角色為「
              {currentRole ? roleLabels[currentRole] : "未指派"}」，僅「
              {requiredRoleLabel}」可存取此專區。
            </p>
            <div className="flex flex-wrap gap-3">
              <Link
                href="/profile"
                className="inline-flex rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-ink hover:bg-slate-50"
              >
                返回健康檔案
              </Link>
              <form action={signOut}>
                <button
                  type="submit"
                  className="inline-flex rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800"
                >
                  登出並切換帳號
                </button>
              </form>
            </div>
          </div>
        ) : (
          <div className="space-y-2">
            <h2 className="text-lg font-bold text-red-700">無法載入資料</h2>
            <p className="text-sm text-muted">
              驗證帳號或讀取資料庫時發生錯誤，請稍後重新整理頁面。
            </p>
          </div>
        )}
      </section>
    </div>
  );
}

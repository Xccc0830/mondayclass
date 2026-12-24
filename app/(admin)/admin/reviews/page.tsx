import { PlatformNav } from "@/components/common/platform-nav";
import { RoleGuardNotice } from "@/components/common/role-guard-notice";
import { ReviewConsole } from "@/components/features/admin/review-console";
import { demoApplications } from "@/lib/domain/demo-platform";
import { fetchAllVerificationApplications } from "@/lib/repositories/platform";
import { resolveRoleContext } from "@/lib/supabase/role-auth";
import {
  createSupabaseServerClient,
  isLocalDemoAllowed,
  isSupabaseConfigured,
} from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function AdminReviewsPage() {
  if (!isSupabaseConfigured()) {
    const demoMode = isLocalDemoAllowed();
    return (
      <div>
        <PlatformNav currentPath="/admin/reviews" />
        <header className="mb-8">
          <p className="text-sm font-semibold text-brand">管理者專區 · US-07</p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight text-ink">
            教練專業資格審核
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-muted">
            審閱教練提交的證照與資歷文件，並控制審核狀態與公開上架資格。
          </p>
        </header>
        <ReviewConsole
          demoMode={demoMode}
          initialApplications={demoMode ? demoApplications : []}
        />
      </div>
    );
  }

  const supabase = await createSupabaseServerClient();
  const auth = await resolveRoleContext(supabase, ["admin"]);

  if (auth.status === "schema_unavailable" && isLocalDemoAllowed()) {
    return (
      <div>
        <PlatformNav currentPath="/admin/reviews" />
        <header className="mb-8">
          <p className="text-sm font-semibold text-brand">管理者專區 · US-07</p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight text-ink">
            教練專業資格審核
          </h1>
        </header>
        <ReviewConsole demoMode={true} initialApplications={demoApplications} />
      </div>
    );
  }

  if (auth.status !== "authorized") {
    return (
      <RoleGuardNotice
        currentPath="/admin/reviews"
        sectionLabel="管理者專區 · US-07"
        title="教練專業資格審核"
        status={
          auth.status === "unauthenticated"
            ? "unauthenticated"
            : auth.status === "forbidden"
              ? "forbidden"
              : "error"
        }
        currentRole={auth.status === "forbidden" ? auth.role : null}
        requiredRoleLabel="系統管理者"
      />
    );
  }

  const applications = await fetchAllVerificationApplications(supabase);

  return (
    <div>
      <PlatformNav currentPath="/admin/reviews" />
      <header className="mb-8">
        <p className="text-sm font-semibold text-brand">管理者專區 · US-07</p>
        <h1 className="mt-1 text-3xl font-bold tracking-tight text-ink">
          教練專業資格審核
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-muted">
          審閱教練提交的證照與資歷文件，並控制審核狀態與公開上架資格。
        </p>
      </header>
      <ReviewConsole demoMode={false} initialApplications={applications} />
    </div>
  );
}

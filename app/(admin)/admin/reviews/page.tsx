import { PlatformNav } from "@/components/common/platform-nav";
import { ReviewConsole } from "@/components/features/admin/review-console";
import { demoApplications } from "@/lib/domain/demo-platform";
import { isLocalDemoAllowed, isSupabaseConfigured } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default function AdminReviewsPage() {
  const demoMode = !isSupabaseConfigured() && isLocalDemoAllowed();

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

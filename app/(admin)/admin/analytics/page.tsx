import { PlatformNav } from "@/components/common/platform-nav";
import { RoleGuardNotice } from "@/components/common/role-guard-notice";
import { AnalyticsDashboard } from "@/components/features/admin/analytics-dashboard";
import {
  demoBookings,
  demoPayments,
  demoTrainers,
} from "@/lib/domain/demo-platform";
import {
  fetchAdminAnalyticsDataset,
  getTaipeiMonthRange,
} from "@/lib/repositories/platform";
import { resolveRoleContext } from "@/lib/supabase/role-auth";
import {
  createSupabaseServerClient,
  isLocalDemoAllowed,
  isSupabaseConfigured,
} from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function AdminAnalyticsPage() {
  if (!isSupabaseConfigured()) {
    const demoMode = isLocalDemoAllowed();
    return (
      <div>
        <PlatformNav currentPath="/admin/analytics" />
        <header className="mb-8">
          <p className="text-sm font-semibold text-brand">管理者專區 · US-08</p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight text-ink">
            課程交易與數據統計儀表板
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-muted">
            依起訖日期與平台時區統計預約總數、完成課程數、活躍學員、公開教練與未退款抽成金額。
          </p>
        </header>
        <AnalyticsDashboard
          demoMode={demoMode}
          defaultStartDate="2026-12-01"
          defaultEndDate="2026-12-31"
          bookings={demoMode ? demoBookings : []}
          checkinActivityStudentIds={
            demoMode
              ? [{ studentId: "student-active-2", recordDate: "2026-12-22" }]
              : []
          }
          trainers={demoMode ? demoTrainers : []}
          payments={demoMode ? demoPayments : []}
        />
      </div>
    );
  }

  const supabase = await createSupabaseServerClient();
  const auth = await resolveRoleContext(supabase, ["admin"]);

  if (auth.status === "schema_unavailable" && isLocalDemoAllowed()) {
    return (
      <div>
        <PlatformNav currentPath="/admin/analytics" />
        <header className="mb-8">
          <p className="text-sm font-semibold text-brand">管理者專區 · US-08</p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight text-ink">
            課程交易與數據統計儀表板
          </h1>
        </header>
        <AnalyticsDashboard
          demoMode={true}
          defaultStartDate="2026-12-01"
          defaultEndDate="2026-12-31"
          bookings={demoBookings}
          checkinActivityStudentIds={[
            { studentId: "student-active-2", recordDate: "2026-12-22" },
          ]}
          trainers={demoTrainers}
          payments={demoPayments}
        />
      </div>
    );
  }

  if (auth.status !== "authorized") {
    return (
      <RoleGuardNotice
        currentPath="/admin/analytics"
        sectionLabel="管理者專區 · US-08"
        title="課程交易與數據統計儀表板"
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

  const dataset = await fetchAdminAnalyticsDataset(supabase);
  const { startDate, endDate } = getTaipeiMonthRange();

  return (
    <div>
      <PlatformNav currentPath="/admin/analytics" />
      <header className="mb-8">
        <p className="text-sm font-semibold text-brand">管理者專區 · US-08</p>
        <h1 className="mt-1 text-3xl font-bold tracking-tight text-ink">
          課程交易與數據統計儀表板
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-muted">
          依起訖日期與平台時區統計預約總數、完成課程數、活躍學員、公開教練與未退款抽成金額。
        </p>
      </header>
      <AnalyticsDashboard
        demoMode={false}
        defaultStartDate={startDate}
        defaultEndDate={endDate}
        bookings={dataset.bookings}
        checkinActivityStudentIds={dataset.checkinActivityStudentIds}
        trainers={dataset.trainers}
        payments={dataset.payments}
      />
    </div>
  );
}

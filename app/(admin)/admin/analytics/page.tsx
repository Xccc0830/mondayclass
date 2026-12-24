import { PlatformNav } from "@/components/common/platform-nav";
import { AnalyticsDashboard } from "@/components/features/admin/analytics-dashboard";
import {
  demoBookings,
  demoPayments,
  demoTrainers,
} from "@/lib/domain/demo-platform";
import { isLocalDemoAllowed, isSupabaseConfigured } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default function AdminAnalyticsPage() {
  const demoMode = !isSupabaseConfigured() && isLocalDemoAllowed();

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

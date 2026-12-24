import { PlatformNav } from "@/components/common/platform-nav";
import { TrainerBookingWorkspace } from "@/components/features/booking/trainer-booking-workspace";
import { demoBookings, demoTrainers } from "@/lib/domain/demo-platform";
import { isLocalDemoAllowed, isSupabaseConfigured } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default function TrainersPage() {
  const demoMode = !isSupabaseConfigured() && isLocalDemoAllowed();

  return (
    <div>
      <PlatformNav currentPath="/trainers" />
      <header className="mb-8">
        <p className="text-sm font-semibold text-brand">學員專區 · US-03</p>
        <h1 className="mt-1 text-3xl font-bold tracking-tight text-ink">
          線上瀏覽與預約教練課程
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-muted">
          瀏覽已通過專業資格審核且公開的教練專長、收費與空檔時間，並線上預約或提出調課申請。
        </p>
      </header>
      <TrainerBookingWorkspace
        demoMode={demoMode}
        trainers={demoMode ? demoTrainers : []}
        initialBookings={demoMode ? demoBookings : []}
      />
    </div>
  );
}

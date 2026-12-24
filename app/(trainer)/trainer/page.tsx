import { PlatformNav } from "@/components/common/platform-nav";
import { TrainerWorkspace } from "@/components/features/trainer/trainer-workspace";
import { demoBookings, demoFeedbacks } from "@/lib/domain/demo-platform";
import { isLocalDemoAllowed, isSupabaseConfigured } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default function TrainerPage() {
  const demoMode = !isSupabaseConfigured() && isLocalDemoAllowed();

  return (
    <div>
      <PlatformNav currentPath="/trainer" />
      <header className="mb-8">
        <p className="text-sm font-semibold text-brand">
          教練專區 · US-04 / US-05 / US-06
        </p>
        <h1 className="mt-1 text-3xl font-bold tracking-tight text-ink">
          教練工作台
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-muted">
          發布客製化訓練課表與每日營養計畫、審閱學員打卡並提供評語回饋，以及管理開放時段與調課申請。
        </p>
      </header>
      <TrainerWorkspace
        demoMode={demoMode}
        initialPendingRequests={
          demoMode
            ? demoBookings.filter((item) => item.requestStatus === "pending")
            : []
        }
        initialFeedbacks={demoMode ? demoFeedbacks : []}
      />
    </div>
  );
}

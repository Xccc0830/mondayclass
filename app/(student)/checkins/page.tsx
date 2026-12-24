import { PlatformNav } from "@/components/common/platform-nav";
import { CheckinWorkspace } from "@/components/features/checkins/checkin-workspace";
import { demoMeals, demoWorkouts } from "@/lib/domain/demo-platform";
import { isLocalDemoAllowed, isSupabaseConfigured } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default function CheckinsPage() {
  const demoMode = !isSupabaseConfigured() && isLocalDemoAllowed();

  return (
    <div>
      <PlatformNav currentPath="/checkins" />
      <header className="mb-8">
        <p className="text-sm font-semibold text-brand">學員專區 · US-02</p>
        <h1 className="mt-1 text-3xl font-bold tracking-tight text-ink">
          每日飲食與運動紀錄打卡
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-muted">
          上傳餐點照片、熱量與運動日誌，系統依目標優先序即時計算每日達成率。
        </p>
      </header>
      <CheckinWorkspace
        demoMode={demoMode}
        defaultDate="2026-12-24"
        initialMeals={demoMode ? demoMeals : []}
        initialWorkouts={demoMode ? demoWorkouts : []}
        trainerPlan={
          demoMode
            ? { calories: 2000, carbohydrateG: 200, proteinG: 150, fatG: 67 }
            : null
        }
        personalTarget={null}
      />
    </div>
  );
}

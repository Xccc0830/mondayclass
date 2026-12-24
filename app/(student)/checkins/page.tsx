import { PlatformNav } from "@/components/common/platform-nav";
import { RoleGuardNotice } from "@/components/common/role-guard-notice";
import { CheckinWorkspace } from "@/components/features/checkins/checkin-workspace";
import { demoMeals, demoWorkouts } from "@/lib/domain/demo-platform";
import {
  fetchStudentCheckinContext,
  getTaipeiTodayIsoDate,
} from "@/lib/repositories/platform";
import { resolveRoleContext } from "@/lib/supabase/role-auth";
import {
  createSupabaseServerClient,
  isLocalDemoAllowed,
  isSupabaseConfigured,
} from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function CheckinsPage() {
  if (!isSupabaseConfigured()) {
    const demoMode = isLocalDemoAllowed();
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
          initialFeedbacks={[]}
          workoutPlans={[]}
          nutritionPlans={[]}
        />
      </div>
    );
  }

  const supabase = await createSupabaseServerClient();
  const auth = await resolveRoleContext(supabase, ["student"]);

  if (auth.status === "schema_unavailable" && isLocalDemoAllowed()) {
    return (
      <div>
        <PlatformNav currentPath="/checkins" />
        <header className="mb-8">
          <p className="text-sm font-semibold text-brand">學員專區 · US-02</p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight text-ink">
            每日飲食與運動紀錄打卡
          </h1>
        </header>
        <CheckinWorkspace
          demoMode={true}
          defaultDate="2026-12-24"
          initialMeals={demoMeals}
          initialWorkouts={demoWorkouts}
          trainerPlan={{ calories: 2000, carbohydrateG: 200, proteinG: 150, fatG: 67 }}
          personalTarget={null}
          initialFeedbacks={[]}
          workoutPlans={[]}
          nutritionPlans={[]}
        />
      </div>
    );
  }

  if (auth.status !== "authorized") {
    return (
      <RoleGuardNotice
        currentPath="/checkins"
        sectionLabel="學員專區 · US-02"
        title="每日飲食與運動紀錄打卡"
        status={
          auth.status === "unauthenticated"
            ? "unauthenticated"
            : auth.status === "forbidden"
              ? "forbidden"
              : "error"
        }
        currentRole={auth.status === "forbidden" ? auth.role : null}
        requiredRoleLabel="學員"
      />
    );
  }

  const data = await fetchStudentCheckinContext(supabase, auth.userId);
  const today = getTaipeiTodayIsoDate();
  const latestPlan = data.nutritionPlans[0] ?? null;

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
        demoMode={false}
        defaultDate={today}
        initialMeals={data.meals}
        initialWorkouts={data.workouts}
        trainerPlan={
          latestPlan
            ? {
                calories: latestPlan.dailyCalorieTarget,
                carbohydrateG: latestPlan.carbTargetG,
                proteinG: latestPlan.proteinTargetG,
                fatG: latestPlan.fatTargetG,
              }
            : null
        }
        personalTarget={data.personalTarget}
        initialFeedbacks={data.feedbacks}
        workoutPlans={data.workoutPlans}
        nutritionPlans={data.nutritionPlans}
      />
    </div>
  );
}

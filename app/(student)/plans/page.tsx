"use client";

import { useMemo } from "react";
import { Dumbbell, Flame } from "lucide-react";
import { StudentScheduleCalendar } from "@/components/features/calendar/student-schedule-calendar";
import { usePlatformStore } from "@/lib/demo/platform-store";

export default function StudentPlansPage() {
  const { state } = usePlatformStore();

  const publishedWorkouts = useMemo(
    () =>
      state.workoutPlans.filter(
        (p) => p.studentId === state.currentStudentId && p.status === "published",
      ),
    [state.workoutPlans, state.currentStudentId],
  );

  const publishedNutrition = useMemo(
    () =>
      state.nutritionPlans.filter(
        (p) => p.studentId === state.currentStudentId && p.status === "published",
      ),
    [state.nutritionPlans, state.currentStudentId],
  );

  const myBookings = useMemo(
    () => state.bookings.filter((b) => b.studentId === state.currentStudentId),
    [state.bookings, state.currentStudentId],
  );

  return (
    <div className="space-y-6">
      <header>
        <p className="text-sm font-semibold text-brand">US-04 · 學員專區</p>
        <h1 className="mt-1 text-2xl font-bold text-ink">
          我的課表、營養計畫與課程行事曆
        </h1>
        <p className="mt-1 text-sm text-muted">
          透過行事曆檢視每日預約的教練課程與教練已發布的訓練課表。
        </p>
      </header>

      <StudentScheduleCalendar
        bookings={myBookings}
        workoutPlans={publishedWorkouts}
        title="我的課表與上課行事曆"
      />

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center gap-2">
            <Dumbbell className="h-5 w-5 text-brand" />
            <h2 className="text-base font-bold text-ink">
              已發布訓練課表（{publishedWorkouts.length}）
            </h2>
          </div>

          {publishedWorkouts.length === 0 ? (
            <p className="text-sm text-muted">目前尚無已發布的訓練課表。</p>
          ) : (
            publishedWorkouts.map((plan) => (
              <div
                key={plan.id}
                className="space-y-3 rounded-xl border border-slate-100 bg-slate-50/70 p-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="font-bold text-ink">{plan.title}</h3>
                    <p className="text-xs text-muted">
                      指導教練：{plan.trainerName} · 適用：{plan.applicableDate}（
                      {plan.weeklyDayLabel}）
                    </p>
                  </div>
                  <span className="rounded-full bg-teal-50 px-2.5 py-0.5 text-xs font-semibold text-brand">
                    已發布
                  </span>
                </div>

                <ul className="space-y-1.5 text-sm">
                  {plan.exercises.map((ex) => (
                    <li
                      key={ex.id}
                      className="flex items-center justify-between rounded-lg bg-white px-3 py-2 text-xs"
                    >
                      <span className="font-semibold text-ink">
                        {ex.exerciseName}
                      </span>
                      <span className="text-muted">
                        {ex.sets} 組 × {ex.reps} 下
                        {ex.suggestedWeightKg !== null
                          ? ` · 建議 ${ex.suggestedWeightKg} kg`
                          : ""}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            ))
          )}
        </section>

        <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center gap-2">
            <Flame className="h-5 w-5 text-brand" />
            <h2 className="text-base font-bold text-ink">
              已發布每日營養計畫（{publishedNutrition.length}）
            </h2>
          </div>

          {publishedNutrition.length === 0 ? (
            <p className="text-sm text-muted">目前尚無已發布的每日營養計畫。</p>
          ) : (
            publishedNutrition.map((np) => (
              <div
                key={np.id}
                className="space-y-3 rounded-xl border border-slate-100 bg-slate-50/70 p-4"
              >
                <div className="flex items-center justify-between">
                  <div>
                    <p className="font-bold text-ink">
                      目標日期：{np.targetDate}
                    </p>
                    <p className="text-xs text-muted">
                      指導教練：{np.trainerName} · 目標熱量 {np.calories} kcal
                    </p>
                  </div>
                  <span className="rounded-full bg-teal-50 px-2.5 py-0.5 text-xs font-semibold text-brand">
                    已發布
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-2 text-center text-xs">
                  <div className="rounded-lg bg-white p-2.5">
                    <p className="text-muted">碳水 ({np.carbsPercent}%)</p>
                    <p className="mt-1 font-bold text-ink">{np.carbsG} 公克</p>
                  </div>
                  <div className="rounded-lg bg-white p-2.5">
                    <p className="text-muted">蛋白質 ({np.proteinPercent}%)</p>
                    <p className="mt-1 font-bold text-ink">{np.proteinG} 公克</p>
                  </div>
                  <div className="rounded-lg bg-white p-2.5">
                    <p className="text-muted">脂肪 ({np.fatPercent}%)</p>
                    <p className="mt-1 font-bold text-ink">{np.fatG} 公克</p>
                  </div>
                </div>
              </div>
            ))
          )}
        </section>
      </div>
    </div>
  );
}

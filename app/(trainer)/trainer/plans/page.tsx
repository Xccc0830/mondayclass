"use client";

import { useMemo, useState } from "react";
import { ClipboardList, Flame, Plus, Trash2 } from "lucide-react";
import { usePlatformStore } from "@/lib/demo/platform-store";
import { validateAndComputeNutritionPlan } from "@/lib/domain/plan-nutrition";
import type { WorkoutExerciseItem } from "@/types/platform";

export default function TrainerPlansPage() {
  const { state, saveWorkoutPlan, saveNutritionPlan } = usePlatformStore();

  const assignedStudents = useMemo(() => {
    const ids = new Set(
      state.relationships
        .filter(
          (r) => r.trainerId === state.currentTrainerId && r.status === "active",
        )
        .map((r) => r.studentId),
    );
    return state.students.filter((s) => ids.has(s.id));
  }, [state.relationships, state.currentTrainerId, state.students]);

  const [studentId, setStudentId] = useState(assignedStudents[0]?.id ?? "s1");

  // 課表編輯狀態
  const [planTitle, setPlanTitle] = useState("週四上肢推拉肌力課表");
  const [applicableDate, setApplicableDate] = useState("2026-12-24");
  const [weeklyDayLabel, setWeeklyDayLabel] = useState("每週四");
  const [exercises, setExercises] = useState<WorkoutExerciseItem[]>([
    {
      id: "tmp-1",
      exerciseName: "啞鈴臥推",
      sets: 4,
      reps: 10,
      suggestedWeightKg: 20,
    },
  ]);
  const [workoutBanner, setWorkoutBanner] = useState<{
    ok: boolean;
    text: string;
  } | null>(null);

  // 營養計畫狀態
  const [targetDate, setTargetDate] = useState("2026-12-23");
  const [calories, setCalories] = useState(2000);
  const [carbsPercent, setCarbsPercent] = useState(40);
  const [proteinPercent, setProteinPercent] = useState(30);
  const [fatPercent, setFatPercent] = useState(30);
  const [nutritionBanner, setNutritionBanner] = useState<{
    ok: boolean;
    text: string;
  } | null>(null);

  const macroPreview = useMemo(
    () =>
      validateAndComputeNutritionPlan({
        calories,
        carbsPercent,
        proteinPercent,
        fatPercent,
      }),
    [calories, carbsPercent, proteinPercent, fatPercent],
  );

  const handleAddExercise = () => {
    setExercises((prev) => [
      ...prev,
      {
        id: `tmp-${Date.now()}`,
        exerciseName: state.exerciseLibrary[0]?.name ?? "槓鈴深蹲",
        sets: 3,
        reps: 10,
        suggestedWeightKg: null,
      },
    ]);
  };

  const handleSaveWorkout = (status: "draft" | "published") => {
    const res = saveWorkoutPlan({
      studentId,
      title: planTitle,
      applicableDate,
      weeklyDayLabel,
      status,
      exercises,
    });
    setWorkoutBanner({ ok: res.ok, text: res.message });
  };

  const handleSaveNutrition = (status: "draft" | "published") => {
    const res = saveNutritionPlan({
      studentId,
      targetDate,
      calories,
      carbsPercent,
      proteinPercent,
      fatPercent,
      status,
    });
    setNutritionBanner({ ok: res.ok, text: res.message });
  };

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-semibold text-brand">US-04 · 教練專區</p>
          <h1 className="mt-1 text-2xl font-bold text-ink">
            客製化課表與每日營養計畫發布
          </h1>
          <p className="mt-1 text-sm text-muted">
            學員僅可查看已發布版本；營養計畫三大營養素比例總和須為 100%。
          </p>
        </div>

        <label className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-medium shadow-sm">
          <span className="text-muted">指派學員：</span>
          <select
            value={studentId}
            onChange={(e) => setStudentId(e.target.value)}
            className="bg-transparent font-semibold text-ink focus:outline-none"
          >
            {assignedStudents.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </label>
      </header>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* 訓練課表建立 */}
        <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center gap-2">
            <ClipboardList className="h-5 w-5 text-brand" />
            <h2 className="text-base font-bold text-ink">建立訓練課表</h2>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block text-xs font-medium text-slate-700 sm:col-span-2">
              課表名稱 *
              <input
                type="text"
                value={planTitle}
                onChange={(e) => setPlanTitle(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
            </label>
            <label className="block text-xs font-medium text-slate-700">
              適用日期 *
              <input
                type="date"
                value={applicableDate}
                onChange={(e) => setApplicableDate(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
            </label>
            <label className="block text-xs font-medium text-slate-700">
              每週訓練日標籤
              <input
                type="text"
                value={weeklyDayLabel}
                onChange={(e) => setWeeklyDayLabel(e.target.value)}
                placeholder="例：每週四"
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
            </label>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-700">
                動作項目（從動作庫選取）
              </span>
              <button
                type="button"
                onClick={handleAddExercise}
                className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-200"
              >
                <Plus className="h-3.5 w-3.5" />
                新增動作
              </button>
            </div>

            {exercises.map((item, idx) => (
              <div
                key={item.id}
                className="grid grid-cols-12 items-end gap-2 rounded-xl bg-slate-50 p-3"
              >
                <label className="col-span-5 text-[11px] font-medium text-slate-700">
                  動作名稱
                  <select
                    value={item.exerciseName}
                    onChange={(e) =>
                      setExercises((prev) =>
                        prev.map((x, i) =>
                          i === idx ? { ...x, exerciseName: e.target.value } : x,
                        ),
                      )
                    }
                    className="mt-1 w-full rounded border border-slate-200 bg-white px-2 py-1.5 text-xs"
                  >
                    {state.exerciseLibrary.map((lib) => (
                      <option key={lib.id} value={lib.name}>
                        {lib.name}（{lib.category}）
                      </option>
                    ))}
                  </select>
                </label>
                <label className="col-span-2 text-[11px] font-medium text-slate-700">
                  組數
                  <input
                    type="number"
                    value={item.sets}
                    onChange={(e) =>
                      setExercises((prev) =>
                        prev.map((x, i) =>
                          i === idx ? { ...x, sets: Number(e.target.value) } : x,
                        ),
                      )
                    }
                    className="mt-1 w-full rounded border border-slate-200 bg-white px-2 py-1.5 text-xs"
                  />
                </label>
                <label className="col-span-2 text-[11px] font-medium text-slate-700">
                  次數
                  <input
                    type="number"
                    value={item.reps}
                    onChange={(e) =>
                      setExercises((prev) =>
                        prev.map((x, i) =>
                          i === idx ? { ...x, reps: Number(e.target.value) } : x,
                        ),
                      )
                    }
                    className="mt-1 w-full rounded border border-slate-200 bg-white px-2 py-1.5 text-xs"
                  />
                </label>
                <label className="col-span-2 text-[11px] font-medium text-slate-700">
                  重量(kg)
                  <input
                    type="number"
                    value={item.suggestedWeightKg ?? ""}
                    placeholder="選填"
                    onChange={(e) =>
                      setExercises((prev) =>
                        prev.map((x, i) =>
                          i === idx
                            ? {
                                ...x,
                                suggestedWeightKg:
                                  e.target.value === ""
                                    ? null
                                    : Number(e.target.value),
                              }
                            : x,
                        ),
                      )
                    }
                    className="mt-1 w-full rounded border border-slate-200 bg-white px-2 py-1.5 text-xs"
                  />
                </label>
                <button
                  type="button"
                  onClick={() =>
                    setExercises((prev) => prev.filter((_, i) => i !== idx))
                  }
                  className="col-span-1 flex h-8 items-center justify-center rounded text-slate-400 hover:bg-red-50 hover:text-red-600"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>

          {workoutBanner ? (
            <p
              className={`rounded-lg px-3 py-2 text-xs font-medium ${
                workoutBanner.ok
                  ? "bg-teal-50 text-teal-900"
                  : "bg-red-50 text-red-700"
              }`}
            >
              {workoutBanner.text}
            </p>
          ) : null}

          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => handleSaveWorkout("draft")}
              className="flex-1 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              儲存草稿
            </button>
            <button
              type="button"
              onClick={() => handleSaveWorkout("published")}
              className="flex-1 rounded-xl bg-brand px-4 py-2.5 text-sm font-semibold text-white hover:opacity-95"
            >
              發布課表給學員
            </button>
          </div>
        </section>

        {/* 每日營養計畫設定 */}
        <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center gap-2">
            <Flame className="h-5 w-5 text-brand" />
            <h2 className="text-base font-bold text-ink">設定每日營養計畫</h2>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block text-xs font-medium text-slate-700">
              目標日期 *
              <input
                type="date"
                value={targetDate}
                onChange={(e) => setTargetDate(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
            </label>
            <label className="block text-xs font-medium text-slate-700">
              每日目標熱量（kcal）*
              <input
                type="number"
                value={calories}
                onChange={(e) => setCalories(Number(e.target.value))}
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
            </label>
            <label className="block text-xs font-medium text-slate-700">
              碳水化合物比例（%）
              <input
                type="number"
                value={carbsPercent}
                onChange={(e) => setCarbsPercent(Number(e.target.value))}
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
            </label>
            <label className="block text-xs font-medium text-slate-700">
              蛋白質比例（%）
              <input
                type="number"
                value={proteinPercent}
                onChange={(e) => setProteinPercent(Number(e.target.value))}
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
            </label>
            <label className="block text-xs font-medium text-slate-700">
              脂肪比例（%）
              <input
                type="number"
                value={fatPercent}
                onChange={(e) => setFatPercent(Number(e.target.value))}
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
            </label>
          </div>

          <div className="rounded-xl bg-slate-50 p-4 text-xs">
            {macroPreview.success && macroPreview.grams ? (
              <div className="space-y-1">
                <p className="font-semibold text-teal-800">
                  比例總和：100% · 自動換算每日克數：
                </p>
                <p className="text-slate-700">
                  碳水 {macroPreview.grams.carbsG} g（4 kcal/g）· 蛋白質{" "}
                  {macroPreview.grams.proteinG} g（4 kcal/g）· 脂肪{" "}
                  {macroPreview.grams.fatG} g（9 kcal/g）
                </p>
              </div>
            ) : (
              <p className="font-semibold text-red-700">{macroPreview.error}</p>
            )}
          </div>

          {nutritionBanner ? (
            <p
              className={`rounded-lg px-3 py-2 text-xs font-medium ${
                nutritionBanner.ok
                  ? "bg-teal-50 text-teal-900"
                  : "bg-red-50 text-red-700"
              }`}
            >
              {nutritionBanner.text}
            </p>
          ) : null}

          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => handleSaveNutrition("draft")}
              className="flex-1 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              儲存草稿
            </button>
            <button
              type="button"
              onClick={() => handleSaveNutrition("published")}
              className="flex-1 rounded-xl bg-brand px-4 py-2.5 text-sm font-semibold text-white hover:opacity-95"
            >
              發布營養計畫
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}

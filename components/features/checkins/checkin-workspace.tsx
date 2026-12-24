"use client";

import { useState, type FormEvent } from "react";
import {
  calculateDailyNutritionSummary,
  validateMealCheckin,
  validateMealPhoto,
  validateWorkoutCheckin,
} from "@/lib/domain/checkins";
import type {
  MealCheckinRecord,
  NutritionTarget,
  WorkoutCheckinRecord,
} from "@/types/platform";

interface CheckinWorkspaceProps {
  demoMode: boolean;
  defaultDate: string;
  initialMeals: MealCheckinRecord[];
  initialWorkouts: WorkoutCheckinRecord[];
  trainerPlan: NutritionTarget | null;
  personalTarget: NutritionTarget | null;
}

export function CheckinWorkspace({
  demoMode,
  defaultDate,
  initialMeals,
  initialWorkouts,
  trainerPlan,
  personalTarget,
}: CheckinWorkspaceProps) {
  const [selectedDate, setSelectedDate] = useState(defaultDate);
  const [meals, setMeals] = useState<MealCheckinRecord[]>(initialMeals);
  const [workouts, setWorkouts] =
    useState<WorkoutCheckinRecord[]>(initialWorkouts);

  const [mealName, setMealName] = useState("");
  const [calories, setCalories] = useState("");
  const [carbohydrateG, setCarbohydrateG] = useState("");
  const [proteinG, setProteinG] = useState("");
  const [fatG, setFatG] = useState("");
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [mealErrors, setMealErrors] = useState<Record<string, string>>({});
  const [mealNotice, setMealNotice] = useState<string | null>(null);

  const [exerciseName, setExerciseName] = useState("");
  const [startedAt, setStartedAt] = useState("19:00");
  const [durationMinutes, setDurationMinutes] = useState("");
  const [notes, setNotes] = useState("");
  const [workoutErrors, setWorkoutErrors] = useState<Record<string, string>>(
    {},
  );
  const [workoutNotice, setWorkoutNotice] = useState<string | null>(null);

  const dailyMeals = meals.filter((item) => item.recordDate === selectedDate);
  const dailyWorkouts = workouts.filter(
    (item) => item.recordDate === selectedDate,
  );
  const summary = calculateDailyNutritionSummary(
    dailyMeals,
    trainerPlan,
    personalTarget,
  );

  function handleMealSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMealNotice(null);

    const validation = validateMealCheckin({
      mealName,
      recordDate: selectedDate,
      calories,
      carbohydrateG,
      proteinG,
      fatG,
      photo: photoFile
        ? { mimeType: photoFile.type, sizeBytes: photoFile.size }
        : null,
    });

    if (!validation.success) {
      setMealErrors(validation.errors);
      return;
    }

    const newRecord: MealCheckinRecord = {
      id: `meal-${Date.now()}`,
      studentId: "demo-student",
      ...validation.value,
      photoName: photoFile?.name ?? null,
    };
    setMeals((prev) => [newRecord, ...prev]);
    setMealErrors({});
    setMealName("");
    setCalories("");
    setCarbohydrateG("");
    setProteinG("");
    setFatG("");
    setPhotoFile(null);
    setMealNotice("已新增飲食打卡紀錄。");
  }

  function handleWorkoutSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setWorkoutNotice(null);

    const validation = validateWorkoutCheckin({
      exerciseName,
      recordDate: selectedDate,
      startedAt,
      durationMinutes,
      notes,
    });

    if (!validation.success) {
      setWorkoutErrors(validation.errors);
      return;
    }

    const newRecord: WorkoutCheckinRecord = {
      id: `workout-${Date.now()}`,
      studentId: "demo-student",
      ...validation.value,
    };
    setWorkouts((prev) => [newRecord, ...prev]);
    setWorkoutErrors({});
    setExerciseName("");
    setDurationMinutes("");
    setNotes("");
    setWorkoutNotice("已新增運動打卡紀錄。");
  }

  const summaryItems = [
    { key: "熱量（kcal）", metric: summary.calories },
    { key: "碳水化合物（公克）", metric: summary.carbohydrateG },
    { key: "蛋白質（公克）", metric: summary.proteinG },
    { key: "脂肪（公克）", metric: summary.fatG },
  ];

  return (
    <div className="space-y-6">
      {demoMode ? (
        <aside
          className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950"
          role="status"
        >
          <strong>本機展示模式（US-02）</strong>：打卡紀錄暫存於目前瀏覽器工作階段，未連線至 Supabase。
        </aside>
      ) : null}

      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-bold text-ink">當日營養達成率</h2>
            <p className="mt-1 text-xs text-muted">
              目標優先序：教練營養計畫 &gt; 個人每日目標；無目標顯示「未設定」。
            </p>
          </div>
          <label className="text-sm font-medium text-ink">
            紀錄日期
            <input
              type="date"
              className="form-input mt-1 w-44"
              value={selectedDate}
              onChange={(event) => setSelectedDate(event.target.value)}
            />
          </label>
        </div>

        <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {summaryItems.map(({ key, metric }) => (
            <div
              key={key}
              className="rounded-xl border border-slate-200 bg-slate-50 p-4"
            >
              <p className="text-xs font-medium text-muted">{key}</p>
              <p className="mt-1 text-2xl font-bold text-ink">{metric.label}</p>
              <p className="mt-1 text-xs text-muted">
                已記錄 {metric.actual} /{" "}
                {metric.target === null ? "未設定" : metric.target}
              </p>
            </div>
          ))}
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-lg font-bold text-ink">新增飲食紀錄</h2>
          <form onSubmit={handleMealSubmit} className="mt-4 space-y-4">
            <label className="block text-sm font-medium text-ink">
              餐點名稱
              <input
                className="form-input mt-1"
                value={mealName}
                onChange={(event) => setMealName(event.target.value)}
                placeholder="例如：雞胸肉地瓜便當"
              />
              {mealErrors.mealName ? (
                <span className="mt-1 block text-xs text-red-700">
                  {mealErrors.mealName}
                </span>
              ) : null}
            </label>

            <div className="grid grid-cols-2 gap-3">
              <label className="block text-sm font-medium text-ink">
                熱量（kcal）
                <input
                  className="form-input mt-1"
                  type="number"
                  value={calories}
                  onChange={(event) => setCalories(event.target.value)}
                />
                {mealErrors.calories ? (
                  <span className="mt-1 block text-xs text-red-700">
                    {mealErrors.calories}
                  </span>
                ) : null}
              </label>
              <label className="block text-sm font-medium text-ink">
                碳水（公克）
                <input
                  className="form-input mt-1"
                  type="number"
                  value={carbohydrateG}
                  onChange={(event) => setCarbohydrateG(event.target.value)}
                />
                {mealErrors.carbohydrateG ? (
                  <span className="mt-1 block text-xs text-red-700">
                    {mealErrors.carbohydrateG}
                  </span>
                ) : null}
              </label>
              <label className="block text-sm font-medium text-ink">
                蛋白質（公克）
                <input
                  className="form-input mt-1"
                  type="number"
                  value={proteinG}
                  onChange={(event) => setProteinG(event.target.value)}
                />
                {mealErrors.proteinG ? (
                  <span className="mt-1 block text-xs text-red-700">
                    {mealErrors.proteinG}
                  </span>
                ) : null}
              </label>
              <label className="block text-sm font-medium text-ink">
                脂肪（公克）
                <input
                  className="form-input mt-1"
                  type="number"
                  value={fatG}
                  onChange={(event) => setFatG(event.target.value)}
                />
                {mealErrors.fatG ? (
                  <span className="mt-1 block text-xs text-red-700">
                    {mealErrors.fatG}
                  </span>
                ) : null}
              </label>
            </div>

            <label className="block text-sm font-medium text-ink">
              餐點照片（選填，JPG／PNG／WebP，上限 10 MB）
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="mt-1 block w-full text-sm text-muted"
                onChange={(event) => {
                  const file = event.target.files?.[0] ?? null;
                  if (file) {
                    const err = validateMealPhoto({
                      mimeType: file.type,
                      sizeBytes: file.size,
                    });
                    setMealErrors((prev) => ({
                      ...prev,
                      ...(err ? { photo: err } : { photo: "" }),
                    }));
                  }
                  setPhotoFile(file);
                }}
              />
              {mealErrors.photo ? (
                <span className="mt-1 block text-xs text-red-700">
                  {mealErrors.photo}
                </span>
              ) : null}
            </label>

            {mealNotice ? (
              <p className="rounded-lg bg-teal-50 p-2.5 text-sm text-brand" role="status">
                {mealNotice}
              </p>
            ) : null}

            <button
              type="submit"
              className="w-full rounded-lg bg-brand px-4 py-2.5 text-sm font-semibold text-white hover:bg-teal-800"
            >
              儲存飲食紀錄
            </button>
          </form>

          <ul className="mt-5 space-y-2">
            {dailyMeals.map((item) => (
              <li
                key={item.id}
                className="flex items-center justify-between rounded-lg border border-slate-200 px-3 py-2 text-sm"
              >
                <div>
                  <p className="font-semibold text-ink">{item.mealName}</p>
                  <p className="text-xs text-muted">
                    {item.calories} kcal · 碳 {item.carbohydrateG}g · 蛋{" "}
                    {item.proteinG}g · 脂 {item.fatG}g
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setMeals((prev) => prev.filter((m) => m.id !== item.id))
                  }
                  className="text-xs font-medium text-red-700 hover:underline"
                >
                  刪除
                </button>
              </li>
            ))}
          </ul>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-lg font-bold text-ink">新增運動紀錄</h2>
          <form onSubmit={handleWorkoutSubmit} className="mt-4 space-y-4">
            <label className="block text-sm font-medium text-ink">
              運動項目
              <input
                className="form-input mt-1"
                value={exerciseName}
                onChange={(event) => setExerciseName(event.target.value)}
                placeholder="例如：有氧慢跑／重訓深蹲"
              />
              {workoutErrors.exerciseName ? (
                <span className="mt-1 block text-xs text-red-700">
                  {workoutErrors.exerciseName}
                </span>
              ) : null}
            </label>

            <div className="grid grid-cols-2 gap-3">
              <label className="block text-sm font-medium text-ink">
                開始時間
                <input
                  type="time"
                  className="form-input mt-1"
                  value={startedAt}
                  onChange={(event) => setStartedAt(event.target.value)}
                />
              </label>
              <label className="block text-sm font-medium text-ink">
                運動時長（分鐘）
                <input
                  type="number"
                  className="form-input mt-1"
                  value={durationMinutes}
                  onChange={(event) => setDurationMinutes(event.target.value)}
                />
                {workoutErrors.durationMinutes ? (
                  <span className="mt-1 block text-xs text-red-700">
                    {workoutErrors.durationMinutes}
                  </span>
                ) : null}
              </label>
            </div>

            <label className="block text-sm font-medium text-ink">
              備註（選填）
              <input
                className="form-input mt-1"
                value={notes}
                onChange={(event) => setNotes(event.target.value)}
                placeholder="例如：RPE 8、組間休息 90 秒"
              />
            </label>

            {workoutNotice ? (
              <p className="rounded-lg bg-teal-50 p-2.5 text-sm text-brand" role="status">
                {workoutNotice}
              </p>
            ) : null}

            <button
              type="submit"
              className="w-full rounded-lg border border-brand px-4 py-2.5 text-sm font-semibold text-brand hover:bg-teal-50"
            >
              儲存運動紀錄
            </button>
          </form>

          <ul className="mt-5 space-y-2">
            {dailyWorkouts.map((item) => (
              <li
                key={item.id}
                className="flex items-center justify-between rounded-lg border border-slate-200 px-3 py-2 text-sm"
              >
                <div>
                  <p className="font-semibold text-ink">{item.exerciseName}</p>
                  <p className="text-xs text-muted">
                    {item.startedAt} · {item.durationMinutes} 分鐘
                    {item.notes ? ` · ${item.notes}` : ""}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setWorkouts((prev) => prev.filter((w) => w.id !== item.id))
                  }
                  className="text-xs font-medium text-red-700 hover:underline"
                >
                  刪除
                </button>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}

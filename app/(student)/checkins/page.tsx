"use client";

import { useMemo, useState, type ChangeEvent, type FormEvent } from "react";
import { Camera, Dumbbell, Heart, MessageSquare, Trash2, Utensils } from "lucide-react";
import { usePlatformStore } from "@/lib/demo/platform-store";
import { demoProfileStorageKey, readDemoProfile } from "@/lib/domain/demo-profile";
import {
  calculateDailyCheckinSummary,
  resolveDailyTarget,
  validateMealPhoto,
} from "@/lib/domain/checkin";

function getTodayTaipeiDate(): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Taipei",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const y = parts.find((p) => p.type === "year")?.value ?? "2026";
  const m = parts.find((p) => p.type === "month")?.value ?? "12";
  const d = parts.find((p) => p.type === "day")?.value ?? "23";
  return `${y}-${m}-${d}`;
}

export default function CheckinsPage() {
  const { state, addFoodLog, deleteFoodLog, addExerciseLog, deleteExerciseLog } =
    usePlatformStore();

  const [selectedDate, setSelectedDate] = useState<string>(getTodayTaipeiDate);

  // 飲食表單狀態
  const [mealName, setMealName] = useState("");
  const [calories, setCalories] = useState("");
  const [carbsG, setCarbsG] = useState("");
  const [proteinG, setProteinG] = useState("");
  const [fatG, setFatG] = useState("");
  const [photoMeta, setPhotoMeta] = useState<{
    mimeType: string;
    sizeBytes: number;
    url: string;
    fileName: string;
  } | null>(null);
  const [foodMessage, setFoodMessage] = useState<{
    ok: boolean;
    text: string;
  } | null>(null);

  // 運動表單狀態
  const [exerciseName, setExerciseName] = useState("");
  const [performedAt, setPerformedAt] = useState("18:30");
  const [durationMinutes, setDurationMinutes] = useState("");
  const [exerciseMessage, setExerciseMessage] = useState<{
    ok: boolean;
    text: string;
  } | null>(null);

  const dayFoodLogs = useMemo(
    () =>
      state.foodLogs.filter(
        (f) => f.studentId === state.currentStudentId && f.logDate === selectedDate,
      ),
    [state.foodLogs, state.currentStudentId, selectedDate],
  );

  const dayExerciseLogs = useMemo(
    () =>
      state.exerciseLogs.filter(
        (e) => e.studentId === state.currentStudentId && e.logDate === selectedDate,
      ),
    [state.exerciseLogs, state.currentStudentId, selectedDate],
  );

  const personalTarget = useMemo(() => {
    if (typeof window === "undefined") return null;
    const raw =
      window.localStorage.getItem(demoProfileStorageKey) ??
      window.sessionStorage.getItem(demoProfileStorageKey);
    const read = readDemoProfile(raw);
    if (!read.success || !read.profile) {
      return {
        dailyCalorieTarget: 2000,
        dailyCarbohydrateTarget: 200,
        dailyProteinTarget: 140,
        dailyFatTarget: 65,
      };
    }
    return read.profile;
  }, []);

  const trainerPlan = useMemo(
    () =>
      state.nutritionPlans.find(
        (p) =>
          p.studentId === state.currentStudentId &&
          p.targetDate === selectedDate &&
          p.status === "published",
      ) ?? null,
    [state.nutritionPlans, state.currentStudentId, selectedDate],
  );

  const resolvedTarget = useMemo(
    () => resolveDailyTarget(trainerPlan, personalTarget),
    [trainerPlan, personalTarget],
  );

  const summary = useMemo(
    () => calculateDailyCheckinSummary(dayFoodLogs, dayExerciseLogs, resolvedTarget),
    [dayFoodLogs, dayExerciseLogs, resolvedTarget],
  );

  const handlePhotoChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) {
      setPhotoMeta(null);
      return;
    }
    const check = validateMealPhoto({
      mimeType: file.type,
      sizeBytes: file.size,
    });
    if (!check.valid) {
      setFoodMessage({ ok: false, text: check.error });
      setPhotoMeta(null);
      e.target.value = "";
      return;
    }
    const url = URL.createObjectURL(file);
    setPhotoMeta({
      mimeType: file.type,
      sizeBytes: file.size,
      url,
      fileName: file.name,
    });
    setFoodMessage(null);
  };

  const handleFoodSubmit = (e: FormEvent) => {
    e.preventDefault();
    const res = addFoodLog({
      mealName,
      calories: Number(calories),
      carbsG: Number(carbsG || 0),
      proteinG: Number(proteinG || 0),
      fatG: Number(fatG || 0),
      logDate: selectedDate,
      photo: photoMeta
        ? { mimeType: photoMeta.mimeType, sizeBytes: photoMeta.sizeBytes }
        : null,
      photoUrl: photoMeta?.url ?? null,
    });
    setFoodMessage({ ok: res.ok, text: res.message });
    if (res.ok) {
      setMealName("");
      setCalories("");
      setCarbsG("");
      setProteinG("");
      setFatG("");
      setPhotoMeta(null);
    }
  };

  const handleExerciseSubmit = (e: FormEvent) => {
    e.preventDefault();
    const res = addExerciseLog({
      exerciseName,
      performedAt,
      durationMinutes: Number(durationMinutes),
      logDate: selectedDate,
    });
    setExerciseMessage({ ok: res.ok, text: res.message });
    if (res.ok) {
      setExerciseName("");
      setDurationMinutes("");
    }
  };

  const targetSourceLabel =
    resolvedTarget.source === "trainer_plan"
      ? "教練已發布營養計畫（優先套用）"
      : resolvedTarget.source === "personal_target"
        ? "學員個人每日目標"
        : "未設定";

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-semibold text-brand">US-02 · 學員專區</p>
          <h1 className="mt-1 text-2xl font-bold text-ink">
            每日飲食與運動紀錄打卡
          </h1>
          <p className="mt-1 text-sm text-muted">
            紀錄歸屬於選定日期（Asia/Taipei），新增、編輯或刪除後將即時重算達成率。
          </p>
        </div>

        <label className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-medium shadow-sm">
          <span className="text-muted">紀錄日期：</span>
          <input
            type="date"
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
            className="rounded border-0 bg-transparent text-ink focus:outline-none"
          />
        </label>
      </header>

      {/* 當日達成率統計卡片 */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-bold text-ink">
            {selectedDate} 營養與運動達成率
          </h2>
          <span className="rounded-full bg-teal-50 px-3 py-1 text-xs font-semibold text-brand">
            目標來源：{targetSourceLabel}
          </span>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {[
            { label: "熱量", unit: "kcal", stat: summary.calories },
            { label: "碳水化合物", unit: "g", stat: summary.carbs },
            { label: "蛋白質", unit: "g", stat: summary.protein },
            { label: "脂肪", unit: "g", stat: summary.fat },
          ].map((item) => (
            <div key={item.label} className="rounded-xl bg-slate-50 p-4">
              <p className="text-xs font-medium text-muted">{item.label}</p>
              <p className="mt-1 text-lg font-bold text-ink">
                {item.stat.recorded} /{" "}
                {item.stat.target !== null && item.stat.target > 0
                  ? `${item.stat.target} ${item.unit}`
                  : "未設定"}
              </p>
              <p
                className={`mt-1 text-xs font-semibold ${
                  item.stat.percentage === null
                    ? "text-muted"
                    : item.stat.percentage > 100
                      ? "text-amber-700"
                      : "text-brand"
                }`}
              >
                達成率：
                {item.stat.percentage !== null
                  ? `${item.stat.percentage}%`
                  : "未設定"}
              </p>
            </div>
          ))}

          <div className="rounded-xl bg-slate-50 p-4">
            <p className="text-xs font-medium text-muted">當日運動總時長</p>
            <p className="mt-1 text-lg font-bold text-ink">
              {summary.totalExerciseMinutes} 分鐘
            </p>
            <p className="mt-1 text-xs text-muted">
              共 {dayExerciseLogs.length} 筆運動紀錄
            </p>
          </div>
        </div>
      </section>

      {/* 新增紀錄表單 */}
      <div className="grid gap-6 lg:grid-cols-2">
        <form
          onSubmit={handleFoodSubmit}
          className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
        >
          <div className="flex items-center gap-2">
            <Utensils className="h-5 w-5 text-brand" />
            <h2 className="text-base font-bold text-ink">新增飲食紀錄</h2>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block text-xs font-medium text-slate-700 sm:col-span-2">
              餐點名稱 *
              <input
                type="text"
                value={mealName}
                onChange={(e) => setMealName(e.target.value)}
                placeholder="例：舒肥雞胸便當"
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
            </label>
            <label className="block text-xs font-medium text-slate-700">
              熱量（kcal）*
              <input
                type="number"
                value={calories}
                onChange={(e) => setCalories(e.target.value)}
                placeholder="550"
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
            </label>
            <label className="block text-xs font-medium text-slate-700">
              碳水化合物（公克）
              <input
                type="number"
                step="0.1"
                value={carbsG}
                onChange={(e) => setCarbsG(e.target.value)}
                placeholder="60"
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
            </label>
            <label className="block text-xs font-medium text-slate-700">
              蛋白質（公克）
              <input
                type="number"
                step="0.1"
                value={proteinG}
                onChange={(e) => setProteinG(e.target.value)}
                placeholder="40"
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
            </label>
            <label className="block text-xs font-medium text-slate-700">
              脂肪（公克）
              <input
                type="number"
                step="0.1"
                value={fatG}
                onChange={(e) => setFatG(e.target.value)}
                placeholder="15"
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
            </label>
          </div>

          <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-dashed border-slate-300 p-3 text-xs text-muted hover:border-brand">
            <Camera className="h-4 w-4 text-brand" />
            <span>
              {photoMeta
                ? `已選擇：${photoMeta.fileName} (${Math.round(photoMeta.sizeBytes / 1024)} KB)`
                : "附加餐點照片（僅限 JPG、PNG、WebP，單張不超過 10 MB）"}
            </span>
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={handlePhotoChange}
              className="hidden"
            />
          </label>

          {foodMessage ? (
            <p
              className={`rounded-lg px-3 py-2 text-xs font-medium ${
                foodMessage.ok
                  ? "bg-teal-50 text-teal-900"
                  : "bg-red-50 text-red-700"
              }`}
            >
              {foodMessage.text}
            </p>
          ) : null}

          <button
            type="submit"
            className="w-full rounded-xl bg-brand px-4 py-2.5 text-sm font-semibold text-white transition hover:opacity-95"
          >
            送出飲食打卡
          </button>
        </form>

        <form
          onSubmit={handleExerciseSubmit}
          className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
        >
          <div className="flex items-center gap-2">
            <Dumbbell className="h-5 w-5 text-brand" />
            <h2 className="text-base font-bold text-ink">新增運動紀錄</h2>
          </div>

          <div className="space-y-3">
            <label className="block text-xs font-medium text-slate-700">
              運動項目 *
              <input
                type="text"
                value={exerciseName}
                onChange={(e) => setExerciseName(e.target.value)}
                placeholder="例：槓鈴深蹲與核心訓練"
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
            </label>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block text-xs font-medium text-slate-700">
                運動時間 *
                <input
                  type="time"
                  value={performedAt}
                  onChange={(e) => setPerformedAt(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                />
              </label>
              <label className="block text-xs font-medium text-slate-700">
                運動時長（分鐘）*
                <input
                  type="number"
                  value={durationMinutes}
                  onChange={(e) => setDurationMinutes(e.target.value)}
                  placeholder="45"
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                />
              </label>
            </div>
          </div>

          {exerciseMessage ? (
            <p
              className={`rounded-lg px-3 py-2 text-xs font-medium ${
                exerciseMessage.ok
                  ? "bg-teal-50 text-teal-900"
                  : "bg-red-50 text-red-700"
              }`}
            >
              {exerciseMessage.text}
            </p>
          ) : null}

          <button
            type="submit"
            className="w-full rounded-xl bg-ink px-4 py-2.5 text-sm font-semibold text-white transition hover:opacity-95"
          >
            送出運動打卡
          </button>
        </form>
      </div>

      {/* 當日紀錄清單與教練回饋 */}
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h3 className="text-base font-bold text-ink">
            當日飲食紀錄（{dayFoodLogs.length}）
          </h3>
          {dayFoodLogs.length === 0 ? (
            <p className="text-sm text-muted">當日尚無飲食紀錄。</p>
          ) : (
            dayFoodLogs.map((log) => {
              const feedbacks = state.feedbacks.filter(
                (fb) => fb.logType === "food" && fb.logId === log.id,
              );
              const likeCount = state.likes.filter(
                (l) => l.logType === "food" && l.logId === log.id,
              ).length;

              return (
                <div
                  key={log.id}
                  className="space-y-2 rounded-xl border border-slate-100 bg-slate-50/70 p-4"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-semibold text-ink">{log.mealName}</p>
                      <p className="text-xs text-muted">
                        {log.calories} kcal · 碳水 {log.carbsG}g · 蛋白{" "}
                        {log.proteinG}g · 脂肪 {log.fatG}g
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      {likeCount > 0 ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2 py-0.5 text-xs font-medium text-rose-600">
                          <Heart className="h-3 w-3 fill-rose-500" />
                          教練已點讚
                        </span>
                      ) : null}
                      <button
                        type="button"
                        onClick={() => deleteFoodLog(log.id)}
                        className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600"
                        title="刪除飲食紀錄"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                  {log.photoUrl ? (
                    <img
                      src={log.photoUrl}
                      alt={log.mealName}
                      className="h-32 w-48 rounded-lg object-cover"
                    />
                  ) : null}
                  {feedbacks.map((fb) => (
                    <div
                      key={fb.id}
                      className="flex items-start gap-2 rounded-lg bg-white p-2.5 text-xs text-slate-700"
                    >
                      <MessageSquare className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand" />
                      <div>
                        <span className="font-semibold text-brand">
                          {fb.trainerName}：
                        </span>
                        {fb.comment}
                      </div>
                    </div>
                  ))}
                </div>
              );
            })
          )}
        </section>

        <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h3 className="text-base font-bold text-ink">
            當日運動紀錄（{dayExerciseLogs.length}）
          </h3>
          {dayExerciseLogs.length === 0 ? (
            <p className="text-sm text-muted">當日尚無運動紀錄。</p>
          ) : (
            dayExerciseLogs.map((log) => {
              const feedbacks = state.feedbacks.filter(
                (fb) => fb.logType === "exercise" && fb.logId === log.id,
              );
              const likeCount = state.likes.filter(
                (l) => l.logType === "exercise" && l.logId === log.id,
              ).length;

              return (
                <div
                  key={log.id}
                  className="space-y-2 rounded-xl border border-slate-100 bg-slate-50/70 p-4"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-semibold text-ink">{log.exerciseName}</p>
                      <p className="text-xs text-muted">
                        時間 {log.performedAt} · 時長 {log.durationMinutes} 分鐘
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      {likeCount > 0 ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2 py-0.5 text-xs font-medium text-rose-600">
                          <Heart className="h-3 w-3 fill-rose-500" />
                          教練已點讚
                        </span>
                      ) : null}
                      <button
                        type="button"
                        onClick={() => deleteExerciseLog(log.id)}
                        className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600"
                        title="刪除運動紀錄"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                  {feedbacks.map((fb) => (
                    <div
                      key={fb.id}
                      className="flex items-start gap-2 rounded-lg bg-white p-2.5 text-xs text-slate-700"
                    >
                      <MessageSquare className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand" />
                      <div>
                        <span className="font-semibold text-brand">
                          {fb.trainerName}：
                        </span>
                        {fb.comment}
                      </div>
                    </div>
                  ))}
                </div>
              );
            })
          )}
        </section>
      </div>
    </div>
  );
}

"use client";

import { useState, type FormEvent } from "react";
import {
  canApproveReschedule,
  formatBookingDateTime,
  validateAvailabilityWindow,
} from "@/lib/domain/booking";
import {
  validateAndCalculateNutritionPlan,
  validateExerciseItem,
} from "@/lib/domain/plans";
import {
  PLATFORM_TIMEZONE,
  type BookingRecord,
  type CheckinFeedbackRecord,
  type ExerciseItem,
  type NutritionPlanRecord,
} from "@/types/platform";

interface TrainerWorkspaceProps {
  demoMode: boolean;
  initialPendingRequests: BookingRecord[];
  initialFeedbacks: CheckinFeedbackRecord[];
}

export function TrainerWorkspace({
  demoMode,
  initialPendingRequests,
  initialFeedbacks,
}: TrainerWorkspaceProps) {
  // US-04: 課表與營養計畫
  const [exerciseName, setExerciseName] = useState("槓鈴深蹲");
  const [sets, setSets] = useState("4");
  const [reps, setReps] = useState("8");
  const [weightKg, setWeightKg] = useState("60");
  const [exercises, setExercises] = useState<ExerciseItem[]>([
    { name: "槓鈴臥推", sets: 4, reps: 10, suggestedWeightKg: 50 },
  ]);
  const [exerciseError, setExerciseError] = useState<string | null>(null);

  const [effectiveDate, setEffectiveDate] = useState("2026-12-24");
  const [dailyCalorieTarget, setDailyCalorieTarget] = useState("2000");
  const [carbRatio, setCarbRatio] = useState("40");
  const [proteinRatio, setProteinRatio] = useState("30");
  const [fatRatio, setFatRatio] = useState("30");
  const [nutritionError, setNutritionError] = useState<string | null>(null);
  const [publishedNutrition, setPublishedNutrition] =
    useState<NutritionPlanRecord | null>(null);

  // US-05: 學員打卡審閱與回饋
  const [feedbacks, setFeedbacks] =
    useState<CheckinFeedbackRecord[]>(initialFeedbacks);
  const [comment, setComment] = useState("");
  const [feedbackError, setFeedbackError] = useState<string | null>(null);

  // US-06: 排程與調課審核
  const [startTime, setStartTime] = useState("10:00");
  const [endTime, setEndTime] = useState("18:00");
  const [validFrom, setValidFrom] = useState("2026-12-24");
  const [validTo, setValidTo] = useState("2027-01-31");
  const [scheduleNotice, setScheduleNotice] = useState<string | null>(null);
  const [scheduleError, setScheduleError] = useState<string | null>(null);
  const [requests, setRequests] = useState<BookingRecord[]>(
    initialPendingRequests,
  );
  const [rejectReason, setRejectReason] = useState("");

  function handleAddExercise(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setExerciseError(null);
    const result = validateExerciseItem({
      name: exerciseName,
      sets,
      reps,
      suggestedWeightKg: weightKg,
    });
    if (!result.success) {
      setExerciseError(Object.values(result.errors)[0] ?? "輸入資料無效。");
      return;
    }
    setExercises((prev) => [...prev, result.value]);
    setExerciseName("");
  }

  function handlePublishNutrition(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setNutritionError(null);
    const result = validateAndCalculateNutritionPlan({
      effectiveDate,
      dailyCalorieTarget,
      carbRatioPercent: carbRatio,
      proteinRatioPercent: proteinRatio,
      fatRatioPercent: fatRatio,
    });
    if (!result.success) {
      setNutritionError(Object.values(result.errors)[0] ?? "營養比例無效。");
      return;
    }
    setPublishedNutrition({
      id: `np-${Date.now()}`,
      trainerId: "demo-trainer",
      studentId: "demo-student",
      ...result.value,
      status: "published",
    });
  }

  function handleAddFeedback(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFeedbackError(null);
    if (!comment.trim()) {
      setFeedbackError("請輸入回饋內容，不可送出空白評語。");
      return;
    }
    setFeedbacks((prev) => [
      {
        id: `fb-${Date.now()}`,
        trainerId: "demo-trainer",
        studentId: "demo-student",
        checkinType: "meal",
        checkinId: "meal-1",
        comment: comment.trim(),
        liked: false,
        createdAt: new Date().toISOString(),
      },
      ...prev,
    ]);
    setComment("");
  }

  function handleSaveAvailability(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setScheduleNotice(null);
    setScheduleError(null);
    const err = validateAvailabilityWindow(startTime, endTime, validFrom, validTo);
    if (err) {
      setScheduleError(err);
      return;
    }
    setScheduleNotice(
      `已儲存可預約時段：${validFrom}～${validTo} ${startTime}–${endTime}（${PLATFORM_TIMEZONE}）。`,
    );
  }

  function handleDecision(bookingId: string, approve: boolean) {
    setScheduleNotice(null);
    setScheduleError(null);
    const target = requests.find((item) => item.id === bookingId);
    if (!target) {
      return;
    }

    if (approve && target.changeRequestType === "reschedule") {
      const check = canApproveReschedule(target, requests);
      if (!check.allowed) {
        setScheduleError(check.message);
        return;
      }
    }

    setRequests((prev) =>
      prev.map((item) => {
        if (item.id !== bookingId) {
          return item;
        }
        if (approve) {
          if (item.changeRequestType === "cancel") {
            return { ...item, status: "cancelled", requestStatus: "approved" };
          }
          return {
            ...item,
            startAt: item.requestedStartAt ?? item.startAt,
            endAt: item.requestedEndAt ?? item.endAt,
            requestStatus: "approved",
          };
        }
        return {
          ...item,
          requestStatus: "rejected",
          requestReason: rejectReason.trim() || "教練目前無法配合此申請",
        };
      }),
    );
    setScheduleNotice(approve ? "已同意該申請並更新行程。" : "已拒絕申請並保留原行程。");
    setRejectReason("");
  }

  return (
    <div className="space-y-6">
      {demoMode ? (
        <aside
          className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950"
          role="status"
        >
          <strong>本機展示模式（US-04 / US-05 / US-06）</strong>：提供教練課表發布、學員打卡回饋與調課審核互動預覽。
        </aside>
      ) : null}

      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="text-lg font-bold text-ink">
          US-04 客製化課表與飲食計畫發布
        </h2>
        <div className="mt-4 grid gap-6 lg:grid-cols-2">
          <div>
            <h3 className="text-sm font-semibold text-ink">訓練課表動作</h3>
            <form onSubmit={handleAddExercise} className="mt-3 space-y-3">
              <input
                className="form-input"
                value={exerciseName}
                onChange={(event) => setExerciseName(event.target.value)}
                placeholder="動作名稱（例如：槓鈴深蹲）"
              />
              <div className="grid grid-cols-3 gap-2">
                <input
                  className="form-input"
                  type="number"
                  value={sets}
                  onChange={(event) => setSets(event.target.value)}
                  placeholder="組數"
                />
                <input
                  className="form-input"
                  type="number"
                  value={reps}
                  onChange={(event) => setReps(event.target.value)}
                  placeholder="次數"
                />
                <input
                  className="form-input"
                  type="number"
                  value={weightKg}
                  onChange={(event) => setWeightKg(event.target.value)}
                  placeholder="重量（kg）"
                />
              </div>
              {exerciseError ? (
                <p className="text-xs text-red-700">{exerciseError}</p>
              ) : null}
              <button
                type="submit"
                className="rounded-lg border border-brand px-4 py-2 text-sm font-semibold text-brand hover:bg-teal-50"
              >
                加入動作至課表
              </button>
            </form>
            <ul className="mt-4 space-y-2 text-sm">
              {exercises.map((item, index) => (
                <li
                  key={`${item.name}-${index}`}
                  className="rounded-lg border border-slate-200 px-3 py-2"
                >
                  {item.name}：{item.sets} 組 × {item.reps} 下
                  {item.suggestedWeightKg ? `（建議 ${item.suggestedWeightKg} kg）` : ""}
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h3 className="text-sm font-semibold text-ink">
              每日營養計畫（三大營養素比例總和須為 100%）
            </h3>
            <form onSubmit={handlePublishNutrition} className="mt-3 space-y-3">
              <div className="grid grid-cols-2 gap-2">
                <label className="text-xs font-medium text-muted">
                  適用日期
                  <input
                    type="date"
                    className="form-input mt-1"
                    value={effectiveDate}
                    onChange={(event) => setEffectiveDate(event.target.value)}
                  />
                </label>
                <label className="text-xs font-medium text-muted">
                  目標熱量（kcal）
                  <input
                    type="number"
                    className="form-input mt-1"
                    value={dailyCalorieTarget}
                    onChange={(event) =>
                      setDailyCalorieTarget(event.target.value)
                    }
                  />
                </label>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <label className="text-xs font-medium text-muted">
                  碳水（%）
                  <input
                    type="number"
                    className="form-input mt-1"
                    value={carbRatio}
                    onChange={(event) => setCarbRatio(event.target.value)}
                  />
                </label>
                <label className="text-xs font-medium text-muted">
                  蛋白質（%）
                  <input
                    type="number"
                    className="form-input mt-1"
                    value={proteinRatio}
                    onChange={(event) => setProteinRatio(event.target.value)}
                  />
                </label>
                <label className="text-xs font-medium text-muted">
                  脂肪（%）
                  <input
                    type="number"
                    className="form-input mt-1"
                    value={fatRatio}
                    onChange={(event) => setFatRatio(event.target.value)}
                  />
                </label>
              </div>
              {nutritionError ? (
                <p className="text-xs text-red-700" role="alert">
                  {nutritionError}
                </p>
              ) : null}
              <button
                type="submit"
                className="w-full rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800"
              >
                發布營養計畫並換算克數
              </button>
            </form>
            {publishedNutrition ? (
              <div className="mt-4 rounded-xl bg-teal-50 p-3 text-sm text-ink">
                <p className="font-semibold text-brand">
                  已發布（{publishedNutrition.effectiveDate}）
                </p>
                <p className="mt-1">
                  熱量 {publishedNutrition.dailyCalorieTarget} kcal：碳水{" "}
                  {publishedNutrition.carbTargetG} g · 蛋白質{" "}
                  {publishedNutrition.proteinTargetG} g · 脂肪{" "}
                  {publishedNutrition.fatTargetG} g
                </p>
              </div>
            ) : null}
          </div>
        </div>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="text-lg font-bold text-ink">
          US-05 審閱學員打卡與提供回饋
        </h2>
        <p className="mt-1 text-xs text-muted">
          僅顯示有效指導關係的學員紀錄；不可對非所屬學員或空白評語送出回饋。
        </p>
        <form onSubmit={handleAddFeedback} className="mt-4 flex flex-wrap gap-3">
          <input
            className="form-input flex-1"
            value={comment}
            onChange={(event) => setComment(event.target.value)}
            placeholder="輸入給學員的動作或飲食建議評語..."
          />
          <button
            type="submit"
            className="rounded-lg bg-brand px-5 py-2.5 text-sm font-semibold text-white hover:bg-teal-800"
          >
            送出回饋
          </button>
        </form>
        {feedbackError ? (
          <p className="mt-2 text-xs text-red-700" role="alert">
            {feedbackError}
          </p>
        ) : null}
        <ul className="mt-4 space-y-2">
          {feedbacks.map((fb) => (
            <li
              key={fb.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm"
            >
              <span>{fb.comment}</span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setFeedbacks((prev) =>
                      prev.map((item) =>
                        item.id === fb.id
                          ? { ...item, liked: !item.liked }
                          : item,
                      ),
                    )
                  }
                  className="rounded border border-slate-300 px-2.5 py-1 text-xs font-medium text-ink hover:bg-slate-50"
                >
                  {fb.liked ? "已點讚" : "點讚"}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setFeedbacks((prev) =>
                      prev.filter((item) => item.id !== fb.id),
                    )
                  }
                  className="text-xs text-red-700 hover:underline"
                >
                  刪除
                </button>
              </div>
            </li>
          ))}
        </ul>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="text-lg font-bold text-ink">
          US-06 排程管理與請假／調課處理
        </h2>
        {scheduleNotice ? (
          <p className="mt-3 rounded-lg bg-teal-50 p-3 text-sm text-brand" role="status">
            {scheduleNotice}
          </p>
        ) : null}
        {scheduleError ? (
          <p className="mt-3 rounded-lg bg-red-50 p-3 text-sm text-red-700" role="alert">
            {scheduleError}
          </p>
        ) : null}

        <form
          onSubmit={handleSaveAvailability}
          className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-5"
        >
          <input
            type="date"
            className="form-input"
            value={validFrom}
            onChange={(event) => setValidFrom(event.target.value)}
          />
          <input
            type="date"
            className="form-input"
            value={validTo}
            onChange={(event) => setValidTo(event.target.value)}
          />
          <input
            type="time"
            className="form-input"
            value={startTime}
            onChange={(event) => setStartTime(event.target.value)}
          />
          <input
            type="time"
            className="form-input"
            value={endTime}
            onChange={(event) => setEndTime(event.target.value)}
          />
          <button
            type="submit"
            className="rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800"
          >
            儲存開放時段
          </button>
        </form>

        <div className="mt-5 space-y-3">
          {requests.map((req) => (
            <div
              key={req.id}
              className="rounded-xl border border-slate-200 p-4 text-sm"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="font-semibold text-ink">
                    {req.courseTitle}（
                    {req.changeRequestType === "cancel" ? "取消申請" : "改期申請"}
                    ）
                  </p>
                  <p className="text-xs text-muted">
                    原時段：{formatBookingDateTime(req.startAt, req.timezone)}
                  </p>
                  {req.requestedStartAt ? (
                    <p className="text-xs text-brand">
                      申請新時段：
                      {formatBookingDateTime(req.requestedStartAt, req.timezone)}
                    </p>
                  ) : null}
                  {req.requestStatus !== "pending" ? (
                    <p className="mt-1 text-xs font-medium text-muted">
                      處理結果：
                      {req.requestStatus === "approved" ? "已同意" : "已拒絕"}
                      {req.requestReason ? `（${req.requestReason}）` : ""}
                    </p>
                  ) : null}
                </div>
                {req.requestStatus === "pending" ? (
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      className="form-input w-44 text-xs"
                      value={rejectReason}
                      onChange={(event) => setRejectReason(event.target.value)}
                      placeholder="拒絕原因（選填）"
                    />
                    <button
                      type="button"
                      onClick={() => handleDecision(req.id, true)}
                      className="rounded-lg bg-brand px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-800"
                    >
                      同意
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDecision(req.id, false)}
                      className="rounded-lg border border-red-300 px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-50"
                    >
                      拒絕
                    </button>
                  </div>
                ) : null}
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

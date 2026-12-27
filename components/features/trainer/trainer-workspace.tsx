"use client";

import { useState, useTransition, type FormEvent } from "react";
import {
  createAvailabilitySlotAction,
  createCheckinFeedbackAction,
  decideBookingChangeRequestAction,
  deleteFeedbackAction,
  publishNutritionPlanAction,
  publishWorkoutPlanAction,
  resubmitVerificationApplicationAction,
  toggleFeedbackLikeAction,
} from "@/actions/platform/platformActions";
import {
  canApproveReschedule,
  formatBookingDateTime,
  validateAvailabilityWindow,
} from "@/lib/domain/booking";
import {
  validateAndCalculateNutritionPlan,
  validateExerciseItem,
} from "@/lib/domain/plans";
import { reviewStatusLabels } from "@/lib/domain/review";
import {
  PLATFORM_TIMEZONE,
  type AvailabilitySlot,
  type BookingRecord,
  type CheckinFeedbackRecord,
  type CoachedStudentSummary,
  type ExerciseItem,
  type NutritionPlanRecord,
  type TrainerCheckinItem,
  type VerificationApplicationRecord,
} from "@/types/platform";

interface TrainerWorkspaceProps {
  demoMode: boolean;
  defaultDate: string;
  initialStudents: CoachedStudentSummary[];
  initialCheckins: TrainerCheckinItem[];
  initialPendingRequests: BookingRecord[];
  initialFeedbacks: CheckinFeedbackRecord[];
  initialApplications: VerificationApplicationRecord[];
  initialAvailabilitySlots: AvailabilitySlot[];
}

const weekdayLabels = ["週日", "週一", "週二", "週三", "週四", "週五", "週六"];

export function TrainerWorkspace({
  demoMode,
  defaultDate,
  initialStudents,
  initialCheckins,
  initialPendingRequests,
  initialFeedbacks,
  initialApplications,
  initialAvailabilitySlots,
}: TrainerWorkspaceProps) {
  const [isPending, startTransition] = useTransition();

  // US-04: 課表與營養計畫
  const [selectedStudentId, setSelectedStudentId] = useState(
    initialStudents[0]?.studentId ?? "demo-student",
  );
  const [planTitle, setPlanTitle] = useState("個人化肌力訓練課表");
  const [scheduledDate, setScheduledDate] = useState(defaultDate);
  const [exerciseName, setExerciseName] = useState("槓鈴深蹲");
  const [sets, setSets] = useState("4");
  const [reps, setReps] = useState("8");
  const [weightKg, setWeightKg] = useState("60");
  const [exercises, setExercises] = useState<ExerciseItem[]>([
    { name: "槓鈴臥推", sets: 4, reps: 10, suggestedWeightKg: 50 },
  ]);
  const [exerciseError, setExerciseError] = useState<string | null>(null);
  const [workoutPlanNotice, setWorkoutPlanNotice] = useState<string | null>(
    null,
  );

  const [effectiveDate, setEffectiveDate] = useState(defaultDate);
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
  const [selectedCheckinId, setSelectedCheckinId] = useState(
    initialCheckins[0]?.id ?? "meal-1",
  );
  const [comment, setComment] = useState("");
  const [feedbackError, setFeedbackError] = useState<string | null>(null);
  const [feedbackNotice, setFeedbackNotice] = useState<string | null>(null);

  // US-06: 排程與調課審核
  const [weekday, setWeekday] = useState("5");
  const [startTime, setStartTime] = useState("10:00");
  const [endTime, setEndTime] = useState("18:00");
  const [validFrom, setValidFrom] = useState(defaultDate);
  const [validTo, setValidTo] = useState("2027-01-31");
  const [availabilitySlots, setAvailabilitySlots] = useState<AvailabilitySlot[]>(
    initialAvailabilitySlots,
  );
  const [scheduleNotice, setScheduleNotice] = useState<string | null>(null);
  const [scheduleError, setScheduleError] = useState<string | null>(null);
  const [requests, setRequests] = useState<BookingRecord[]>(
    initialPendingRequests,
  );
  const [rejectReason, setRejectReason] = useState("");

  // AC-07-2: 教練資格審核狀態與補件重新提交
  const [applications, setApplications] =
    useState<VerificationApplicationRecord[]>(initialApplications);
  const [resubmitLicenseName, setResubmitLicenseName] = useState(
    initialApplications.find((a) => a.status === "needs_revision")
      ?.licenseName ?? "",
  );
  const [resubmitFile, setResubmitFile] = useState<File | null>(null);
  const [resubmitNotice, setResubmitNotice] = useState<string | null>(null);
  const [resubmitError, setResubmitError] = useState<string | null>(null);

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

  function handlePublishWorkoutPlan() {
    setExerciseError(null);
    setWorkoutPlanNotice(null);
    if (demoMode) {
      setWorkoutPlanNotice("已發布訓練課表（本機展示模式）。");
      return;
    }
    startTransition(async () => {
      const res = await publishWorkoutPlanAction({
        studentId: selectedStudentId,
        title: planTitle,
        scheduledDate,
        exercises,
      });
      if (!res.success) {
        setExerciseError(res.message);
        return;
      }
      setWorkoutPlanNotice(res.message);
    });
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

    if (demoMode) {
      setPublishedNutrition({
        id: `np-${Date.now()}`,
        trainerId: "demo-trainer",
        studentId: "demo-student",
        ...result.value,
        status: "published",
      });
      return;
    }

    startTransition(async () => {
      const res = await publishNutritionPlanAction({
        studentId: selectedStudentId,
        effectiveDate,
        dailyCalorieTarget,
        carbRatioPercent: carbRatio,
        proteinRatioPercent: proteinRatio,
        fatRatioPercent: fatRatio,
      });
      if (!res.success || !res.data) {
        setNutritionError(res.message);
        return;
      }
      setPublishedNutrition(res.data);
    });
  }

  function handleAddFeedback(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFeedbackError(null);
    setFeedbackNotice(null);
    if (!comment.trim()) {
      setFeedbackError("請輸入回饋內容，不可送出空白評語。");
      return;
    }

    if (demoMode) {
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
      return;
    }

    const targetCheckin = initialCheckins.find((c) => c.id === selectedCheckinId);
    if (!targetCheckin) {
      setFeedbackError("請先選擇一筆學員打卡紀錄。");
      return;
    }

    startTransition(async () => {
      const res = await createCheckinFeedbackAction({
        studentId: targetCheckin.studentId,
        checkinType: targetCheckin.checkinType,
        checkinId: targetCheckin.id,
        comment,
      });
      if (!res.success || !res.data) {
        setFeedbackError(res.message);
        return;
      }
      setFeedbacks((prev) => [res.data!, ...prev]);
      setComment("");
      setFeedbackNotice(res.message);
    });
  }

  function handleToggleLike(fb: CheckinFeedbackRecord) {
    if (demoMode) {
      setFeedbacks((prev) =>
        prev.map((item) =>
          item.id === fb.id ? { ...item, liked: !item.liked } : item,
        ),
      );
      return;
    }
    startTransition(async () => {
      const res = await toggleFeedbackLikeAction(fb.id, !fb.liked);
      if (res.success) {
        setFeedbacks((prev) =>
          prev.map((item) =>
            item.id === fb.id ? { ...item, liked: !item.liked } : item,
          ),
        );
      }
    });
  }

  function handleDeleteFeedback(feedbackId: string) {
    if (demoMode) {
      setFeedbacks((prev) => prev.filter((item) => item.id !== feedbackId));
      return;
    }
    startTransition(async () => {
      const res = await deleteFeedbackAction(feedbackId);
      if (res.success) {
        setFeedbacks((prev) => prev.filter((item) => item.id !== feedbackId));
      } else {
        setFeedbackError(res.message);
      }
    });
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

    if (demoMode) {
      setScheduleNotice(
        `已儲存可預約時段：${validFrom}～${validTo} ${startTime}–${endTime}（${PLATFORM_TIMEZONE}）。`,
      );
      return;
    }

    startTransition(async () => {
      const res = await createAvailabilitySlotAction({
        weekday: Number(weekday),
        startTime,
        endTime,
        validFrom,
        validTo,
      });
      if (!res.success) {
        setScheduleError(res.message);
        return;
      }
      setAvailabilitySlots((prev) => [
        ...prev,
        {
          id: `slot-${Date.now()}`,
          trainerId: "current-trainer",
          weekday: Number(weekday),
          startTime,
          endTime,
          validFrom,
          validTo,
          timezone: PLATFORM_TIMEZONE,
          isException: false,
        },
      ]);
      setScheduleNotice(res.message);
    });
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

    if (demoMode) {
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
      setScheduleNotice(
        approve ? "已同意該申請並更新行程。" : "已拒絕申請並保留原行程。",
      );
      setRejectReason("");
      return;
    }

    startTransition(async () => {
      const res = await decideBookingChangeRequestAction({
        bookingId,
        approve,
        rejectReason,
      });
      if (!res.success) {
        setScheduleError(res.message);
        return;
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
      setScheduleNotice(res.message);
      setRejectReason("");
    });
  }

  function handleResubmitApplication(
    event: FormEvent<HTMLFormElement>,
    appId: string,
  ) {
    event.preventDefault();
    setResubmitNotice(null);
    setResubmitError(null);

    const formData = new FormData();
    formData.set("applicationId", appId);
    formData.set("licenseName", resubmitLicenseName);
    if (resubmitFile) {
      formData.set("documentFile", resubmitFile);
    }

    startTransition(async () => {
      const res = await resubmitVerificationApplicationAction(formData);
      if (!res.success || !res.data) {
        setResubmitError(res.message);
        return;
      }
      setApplications((prev) =>
        prev.map((app) => (app.id === appId ? res.data! : app)),
      );
      setResubmitFile(null);
      setResubmitNotice(res.message);
    });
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

      {applications.length > 0 ? (
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-lg font-bold text-ink">
            US-07 教練專業資格審核狀態與補件
          </h2>
          {resubmitNotice ? (
            <p className="mt-3 rounded-lg bg-teal-50 p-3 text-sm text-brand" role="status">
              {resubmitNotice}
            </p>
          ) : null}
          {resubmitError ? (
            <p className="mt-3 rounded-lg bg-red-50 p-3 text-sm text-red-700" role="alert">
              {resubmitError}
            </p>
          ) : null}
          <div className="mt-4 space-y-4">
            {applications.map((app) => (
              <div
                key={app.id}
                className="rounded-xl border border-slate-200 p-4 text-sm"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="font-semibold text-ink">{app.licenseName}</p>
                    <p className="text-xs text-muted">
                      文件路徑：<code>{app.documentPath}</code>
                    </p>
                  </div>
                  <span className="rounded-full border border-slate-300 bg-slate-50 px-3 py-1 text-xs font-semibold text-ink">
                    狀態：{reviewStatusLabels[app.status]}
                  </span>
                </div>
                {app.reviewComment ? (
                  <p className="mt-2 rounded-lg bg-amber-50 p-2.5 text-xs text-amber-950">
                    管理者審核意見：{app.reviewComment}
                  </p>
                ) : null}

                {app.status === "needs_revision" ? (
                  <form
                    onSubmit={(event) => handleResubmitApplication(event, app.id)}
                    className="mt-4 space-y-3 border-t border-slate-100 pt-3"
                  >
                    <p className="text-xs font-semibold text-brand">
                      需補件重新提交（AC-07-2）
                    </p>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <label className="text-xs font-medium text-ink">
                        證照名稱
                        <input
                          className="form-input mt-1"
                          value={resubmitLicenseName}
                          onChange={(event) =>
                            setResubmitLicenseName(event.target.value)
                          }
                        />
                      </label>
                      <label className="text-xs font-medium text-ink">
                        補件檔案（PDF／JPG／PNG）
                        <input
                          type="file"
                          accept=".pdf,image/jpeg,image/png,image/webp"
                          className="mt-1 block w-full text-xs text-muted"
                          onChange={(event) =>
                            setResubmitFile(event.target.files?.[0] ?? null)
                          }
                        />
                      </label>
                    </div>
                    <button
                      type="submit"
                      disabled={isPending}
                      className="rounded-lg bg-brand px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-50"
                    >
                      重新提交資格審核
                    </button>
                  </form>
                ) : null}
              </div>
            ))}
          </div>
        </section>
      ) : null}

      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-bold text-ink">
            US-04 客製化課表與飲食計畫發布
          </h2>
          {initialStudents.length > 0 ? (
            <label className="flex items-center gap-2 text-xs font-medium text-ink">
              指導學員
              <select
                className="form-input w-48 py-1.5 text-xs"
                value={selectedStudentId}
                onChange={(event) => setSelectedStudentId(event.target.value)}
              >
                {initialStudents.map((s) => (
                  <option key={s.studentId} value={s.studentId}>
                    {s.displayName}
                  </option>
                ))}
              </select>
            </label>
          ) : null}
        </div>

        <div className="mt-4 grid gap-6 lg:grid-cols-2">
          <div>
            <h3 className="text-sm font-semibold text-ink">訓練課表動作</h3>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <input
                className="form-input text-sm"
                value={planTitle}
                onChange={(event) => setPlanTitle(event.target.value)}
                placeholder="課表名稱"
              />
              <input
                type="date"
                className="form-input text-sm"
                value={scheduledDate}
                onChange={(event) => setScheduledDate(event.target.value)}
              />
            </div>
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
              {workoutPlanNotice ? (
                <p className="text-xs text-brand">{workoutPlanNotice}</p>
              ) : null}
              <div className="flex flex-wrap gap-2">
                <button
                  type="submit"
                  className="rounded-lg border border-brand px-4 py-2 text-sm font-semibold text-brand hover:bg-teal-50"
                >
                  加入動作至課表
                </button>
                <button
                  type="button"
                  disabled={isPending}
                  onClick={handlePublishWorkoutPlan}
                  className="rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-50"
                >
                  發布訓練課表
                </button>
              </div>
            </form>
            <ul className="mt-4 space-y-2 text-sm">
              {exercises.map((item, index) => (
                <li
                  key={`${item.name}-${index}`}
                  className="rounded-lg border border-slate-200 px-3 py-2"
                >
                  {item.name}：{item.sets} 組 × {item.reps} 下
                  {item.suggestedWeightKg
                    ? `（建議 ${item.suggestedWeightKg} kg）`
                    : ""}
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
                disabled={isPending}
                className="w-full rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-50"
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

        {initialStudents.length > 0 ? (
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            {initialStudents.map((s) => (
              <div
                key={s.studentId}
                className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs"
              >
                <p className="font-semibold text-ink">{s.displayName}</p>
                <p className="mt-1 text-muted">
                  {s.latestCheckinDate
                    ? `最新打卡：${s.latestCheckinDate}（${s.latestCheckinType === "meal" ? "飲食" : "運動"}）· 未回饋 ${s.unreadCount} 筆`
                    : "尚無紀錄"}
                </p>
              </div>
            ))}
          </div>
        ) : null}

        {initialCheckins.length > 0 ? (
          <div className="mt-3">
            <label className="block text-xs font-medium text-ink">
              選擇欲回饋的學員打卡紀錄
              <select
                className="form-input mt-1 text-xs"
                value={selectedCheckinId}
                onChange={(event) => setSelectedCheckinId(event.target.value)}
              >
                {initialCheckins.map((c) => (
                  <option key={c.id} value={c.id}>
                    [{c.recordDate}] {c.studentName} ·{" "}
                    {c.checkinType === "meal" ? "飲食" : "運動"}：{c.title}（
                    {c.detail}）
                  </option>
                ))}
              </select>
            </label>
          </div>
        ) : null}

        <form onSubmit={handleAddFeedback} className="mt-4 flex flex-wrap gap-3">
          <input
            className="form-input flex-1"
            value={comment}
            onChange={(event) => setComment(event.target.value)}
            placeholder="輸入給學員的動作或飲食建議評語..."
          />
          <button
            type="submit"
            disabled={isPending}
            className="rounded-lg bg-brand px-5 py-2.5 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-50"
          >
            送出回饋
          </button>
        </form>
        {feedbackNotice ? (
          <p className="mt-2 text-xs text-brand" role="status">
            {feedbackNotice}
          </p>
        ) : null}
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
                  disabled={isPending}
                  onClick={() => handleToggleLike(fb)}
                  className="rounded border border-slate-300 px-2.5 py-1 text-xs font-medium text-ink hover:bg-slate-50"
                >
                  {fb.liked ? "已點讚" : "點讚"}
                </button>
                <button
                  type="button"
                  disabled={isPending}
                  onClick={() => handleDeleteFeedback(fb.id)}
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
          className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-6"
        >
          <select
            className="form-input"
            value={weekday}
            onChange={(event) => setWeekday(event.target.value)}
            aria-label="星期"
          >
            {weekdayLabels.map((label, idx) => (
              <option key={label} value={String(idx)}>
                每{label}
              </option>
            ))}
          </select>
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
            disabled={isPending}
            className="rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-50"
          >
            儲存開放時段
          </button>
        </form>

        {availabilitySlots.length > 0 ? (
          <div className="mt-4 flex flex-wrap gap-2">
            {availabilitySlots.map((slot) => (
              <span
                key={slot.id}
                className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs text-ink"
              >
                每{weekdayLabels[slot.weekday]} {slot.startTime.slice(0, 5)}–
                {slot.endTime.slice(0, 5)}（{slot.validFrom}～{slot.validTo}）
              </span>
            ))}
          </div>
        ) : null}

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
                      disabled={isPending}
                      onClick={() => handleDecision(req.id, true)}
                      className="rounded-lg bg-brand px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-50"
                    >
                      同意
                    </button>
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() => handleDecision(req.id, false)}
                      className="rounded-lg border border-red-300 px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50"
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

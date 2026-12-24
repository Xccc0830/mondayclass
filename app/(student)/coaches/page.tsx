"use client";

import { useMemo, useState } from "react";
import {
  ArrowLeft,
  Calendar,
  CheckCircle2,
  Clock,
  Receipt,
  Search,
  ShieldCheck,
  ShoppingBag,
} from "lucide-react";
import { StudentScheduleCalendar } from "@/components/features/calendar/student-schedule-calendar";
import { usePlatformStore } from "@/lib/demo/platform-store";
import {
  computeAvailableSlots,
  formatTaipeiDateTime,
  PLATFORM_TIMEZONE,
} from "@/lib/domain/booking-schedule";
import { filterPublicApprovedTrainers } from "@/lib/domain/qualification";

const UPCOMING_DATES = [
  "2026-12-24",
  "2026-12-25",
  "2026-12-26",
  "2026-12-27",
  "2026-12-28",
  "2026-12-29",
  "2026-12-30",
];

const STATUS_LABELS: Record<string, string> = {
  pending: "待確認",
  confirmed: "已確認",
  completed: "已完成",
  cancelled: "已取消",
  rejected: "已拒絕",
};

export default function CoachesPage() {
  const { state, createBooking, submitBookingChangeRequest } = usePlatformStore();
  const [specialtyFilter, setSpecialtyFilter] = useState("");
  const [selectedTrainerId, setSelectedTrainerId] = useState<string | null>(null);
  const [selectedCourseTitle, setSelectedCourseTitle] = useState("");
  const [selectedSlotKey, setSelectedSlotKey] = useState("");
  const [showPurchaseConfirm, setShowPurchaseConfirm] = useState(false);

  const [feedbackBanner, setFeedbackBanner] = useState<{
    ok: boolean;
    text: string;
  } | null>(null);

  const [activeChangeBookingId, setActiveChangeBookingId] = useState<string | null>(
    null,
  );
  const [changeType, setChangeType] = useState<"cancel" | "reschedule">("cancel");
  const [changeReason, setChangeReason] = useState("");
  const [rescheduleSlotIso, setRescheduleSlotIso] = useState("");

  const visibleTrainers = useMemo(
    () =>
      filterPublicApprovedTrainers(state.trainers, specialtyFilter).filter(
        (trainer) =>
          computeAvailableSlots({
            trainerId: trainer.id,
            dates: UPCOMING_DATES,
            sessionDurationMinutes: trainer.sessionDurationMinutes,
            rules: state.availabilityRules,
            exceptions: state.scheduleExceptions,
            bookings: state.bookings,
          }).length > 0,
      ),
    [
      state.trainers,
      specialtyFilter,
      state.availabilityRules,
      state.scheduleExceptions,
      state.bookings,
    ],
  );

  const selectedTrainer = useMemo(
    () => visibleTrainers.find((t) => t.id === selectedTrainerId) ?? null,
    [visibleTrainers, selectedTrainerId],
  );

  const selectedTrainerSlots = useMemo(() => {
    if (!selectedTrainer) return [];
    return computeAvailableSlots({
      trainerId: selectedTrainer.id,
      dates: UPCOMING_DATES,
      sessionDurationMinutes: selectedTrainer.sessionDurationMinutes,
      rules: state.availabilityRules,
      exceptions: state.scheduleExceptions,
      bookings: state.bookings,
    });
  }, [
    selectedTrainer,
    state.availabilityRules,
    state.scheduleExceptions,
    state.bookings,
  ]);

  const selectedSlot = useMemo(
    () => selectedTrainerSlots.find((s) => s.slotKey === selectedSlotKey) ?? null,
    [selectedTrainerSlots, selectedSlotKey],
  );

  const myBookings = useMemo(
    () =>
      state.bookings.filter((b) => b.studentId === state.currentStudentId),
    [state.bookings, state.currentStudentId],
  );

  const myPublishedWorkouts = useMemo(
    () =>
      state.workoutPlans.filter(
        (p) => p.studentId === state.currentStudentId && p.status === "published",
      ),
    [state.workoutPlans, state.currentStudentId],
  );

  const myPayments = useMemo(
    () =>
      state.payments.filter((p) => p.studentId === state.currentStudentId),
    [state.payments, state.currentStudentId],
  );

  const activeBookingForChange = useMemo(
    () => myBookings.find((b) => b.id === activeChangeBookingId) ?? null,
    [myBookings, activeChangeBookingId],
  );

  const rescheduleSlots = useMemo(() => {
    if (!activeBookingForChange) return [];
    const trainer = state.trainers.find(
      (t) => t.id === activeBookingForChange.trainerId,
    );
    if (!trainer) return [];
    return computeAvailableSlots({
      trainerId: trainer.id,
      dates: UPCOMING_DATES,
      sessionDurationMinutes: trainer.sessionDurationMinutes,
      rules: state.availabilityRules,
      exceptions: state.scheduleExceptions,
      bookings: state.bookings,
    });
  }, [
    activeBookingForChange,
    state.trainers,
    state.availabilityRules,
    state.scheduleExceptions,
    state.bookings,
  ]);

  const handleOpenTrainerDetail = (trainerId: string, firstCourse: string) => {
    setSelectedTrainerId(trainerId);
    setSelectedCourseTitle(firstCourse);
    setSelectedSlotKey("");
    setShowPurchaseConfirm(false);
    setFeedbackBanner(null);
  };

  const handleConfirmPurchase = () => {
    if (!selectedTrainer || !selectedSlot) {
      setFeedbackBanner({ ok: false, text: "請先選擇課程與預約時段。" });
      return;
    }
    const res = createBooking({
      trainerId: selectedTrainer.id,
      startsAtIso: selectedSlot.startsAtIso,
      endsAtIso: selectedSlot.endsAtIso,
      courseTitle:
        selectedCourseTitle || `${selectedTrainer.name} 一對一指導課程`,
    });
    setFeedbackBanner({
      ok: res.ok,
      text: res.ok
        ? "購買並預約成功！已新增一筆購買紀錄，並將這堂課寫入您的行事曆。"
        : res.message,
    });
    if (res.ok) {
      setShowPurchaseConfirm(false);
      setSelectedSlotKey("");
    }
  };

  const handleSubmitChange = () => {
    if (!activeBookingForChange) return;
    const chosenSlot = rescheduleSlots.find(
      (s) => s.startsAtIso === rescheduleSlotIso,
    );
    const res = submitBookingChangeRequest({
      bookingId: activeBookingForChange.id,
      type: changeType,
      requestedStartsAtIso:
        changeType === "reschedule" ? (chosenSlot?.startsAtIso ?? null) : null,
      requestedEndsAtIso:
        changeType === "reschedule" ? (chosenSlot?.endsAtIso ?? null) : null,
      reason: changeReason,
    });
    setFeedbackBanner({ ok: res.ok, text: res.message });
    if (res.ok) {
      setActiveChangeBookingId(null);
      setChangeReason("");
      setRescheduleSlotIso("");
    }
  };

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-semibold text-brand">US-03 · 學員專區</p>
          <h1 className="mt-1 text-2xl font-bold text-ink">
            線上瀏覽與購買／預約教練課程
          </h1>
          <p className="mt-1 text-sm text-muted">
            點擊教練卡片查看詳細介紹、選擇課程與時段並確認購買；購買後將自動建立購買紀錄並同步寫入行事曆。
          </p>
        </div>

        {!selectedTrainer ? (
          <div className="relative w-full sm:w-72">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-muted" />
            <input
              type="text"
              value={specialtyFilter}
              onChange={(e) => setSpecialtyFilter(e.target.value)}
              placeholder="依專長或教練名稱篩選（如：肌力、營養）"
              className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm shadow-sm"
            />
          </div>
        ) : null}
      </header>

      {feedbackBanner ? (
        <div
          className={`rounded-xl px-4 py-3 text-sm font-medium ${
            feedbackBanner.ok
              ? "bg-teal-50 text-teal-900"
              : "bg-red-50 text-red-700"
          }`}
        >
          {feedbackBanner.text}
        </div>
      ) : null}

      {/* 教練詳情與購買課程畫面 vs 外面簡介卡片 */}
      {selectedTrainer ? (
        <section className="space-y-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <button
            type="button"
            onClick={() => setSelectedTrainerId(null)}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand hover:underline"
          >
            <ArrowLeft className="h-4 w-4" />
            返回教練列表
          </button>

          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-5">
            <div className="max-w-2xl space-y-2">
              <div className="flex items-center gap-2">
                <h2 className="text-2xl font-bold text-ink">
                  {selectedTrainer.name}
                </h2>
                <span className="inline-flex items-center gap-1 rounded-full bg-teal-50 px-2.5 py-0.5 text-xs font-semibold text-brand">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  資格審核已通過
                </span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {selectedTrainer.specialties.map((sp) => (
                  <span
                    key={sp}
                    className="rounded-md bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700"
                  >
                    {sp}
                  </span>
                ))}
              </div>
              <p className="pt-1 text-sm leading-6 text-slate-700">
                {selectedTrainer.bio}
              </p>
              <div className="pt-1 text-xs text-muted">
                認證文件：
                {selectedTrainer.documents.map((d) => d.title).join("、") || "已核驗"}
              </div>
            </div>

            <div className="rounded-xl bg-slate-50 px-5 py-4 text-right">
              <p className="text-xs text-muted">單堂課程費用</p>
              <p className="mt-1 text-2xl font-bold text-brand">
                NT$ {selectedTrainer.sessionFeeTwd.toLocaleString()}
              </p>
              <p className="text-xs text-muted">
                時長 {selectedTrainer.sessionDurationMinutes} 分鐘
              </p>
            </div>
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            {/* 步驟 1：選擇課程項目 */}
            <div className="space-y-3">
              <h3 className="text-sm font-bold text-ink">1. 選擇課程內容</h3>
              <div className="space-y-2">
                {selectedTrainer.specialties.map((sp) => {
                  const title = `${selectedTrainer.name}｜${sp}一對一指導`;
                  const active = selectedCourseTitle === title;
                  return (
                    <button
                      key={sp}
                      type="button"
                      onClick={() => setSelectedCourseTitle(title)}
                      className={`flex w-full items-center justify-between rounded-xl border p-3.5 text-left text-sm transition ${
                        active
                          ? "border-brand bg-teal-50/70 font-semibold text-brand"
                          : "border-slate-200 bg-white text-ink hover:bg-slate-50"
                      }`}
                    >
                      <span>{title}</span>
                      <span>NT$ {selectedTrainer.sessionFeeTwd.toLocaleString()}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 步驟 2：選擇可預約時段 */}
            <div className="space-y-3">
              <h3 className="flex items-center gap-1.5 text-sm font-bold text-ink">
                <Clock className="h-4 w-4 text-brand" />
                2. 選擇上課日期與時間（{PLATFORM_TIMEZONE}）
              </h3>
              {selectedTrainerSlots.length === 0 ? (
                <p className="text-xs text-muted">近期尚無可預約空檔。</p>
              ) : (
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {selectedTrainerSlots.slice(0, 12).map((slot) => {
                    const active = selectedSlotKey === slot.slotKey;
                    return (
                      <button
                        key={slot.slotKey}
                        type="button"
                        onClick={() => setSelectedSlotKey(slot.slotKey)}
                        className={`rounded-xl border px-3 py-2 text-xs font-medium transition ${
                          active
                            ? "border-brand bg-brand text-white shadow-sm"
                            : "border-slate-200 bg-slate-50 text-slate-700 hover:border-brand/50"
                        }`}
                      >
                        {slot.date.slice(5)} {slot.startTime}–{slot.endTime}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* 購買課程按鈕與確認購買視窗 */}
          <div className="border-t border-slate-100 pt-4">
            {!showPurchaseConfirm ? (
              <button
                type="button"
                disabled={!selectedSlot}
                onClick={() => setShowPurchaseConfirm(true)}
                className="inline-flex items-center gap-2 rounded-xl bg-brand px-6 py-3 text-sm font-semibold text-white transition hover:opacity-95 disabled:opacity-50"
              >
                <ShoppingBag className="h-4 w-4" />
                {selectedSlot
                  ? `購買課程（${selectedSlot.date} ${selectedSlot.startTime}）`
                  : "請先選擇課程與上課時間"}
              </button>
            ) : (
              <div className="space-y-3 rounded-xl border border-teal-200 bg-teal-50/50 p-4">
                <p className="text-sm font-bold text-ink">確認購買課程明細</p>
                <p className="text-xs text-slate-700">
                  課程：{selectedCourseTitle} · 教練：{selectedTrainer.name}
                </p>
                <p className="text-xs text-slate-700">
                  上課時間：{selectedSlot?.date} {selectedSlot?.startTime}–
                  {selectedSlot?.endTime}（{PLATFORM_TIMEZONE}）
                </p>
                <p className="text-sm font-bold text-brand">
                  應付金額：NT$ {selectedTrainer.sessionFeeTwd.toLocaleString()}
                </p>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={handleConfirmPurchase}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-brand px-5 py-2.5 text-xs font-semibold text-white"
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    確認購買並加入行事曆
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowPurchaseConfirm(false)}
                    className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-medium text-slate-700"
                  >
                    取消
                  </button>
                </div>
              </div>
            )}
          </div>
        </section>
      ) : (
        /* 外面：僅顯示簡介、課程與費用卡片 */
        <section className="grid gap-6 md:grid-cols-2">
          {visibleTrainers.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-6 text-sm text-muted md:col-span-2">
              目前沒有符合篩選條件的公開合格教練。
            </div>
          ) : (
            visibleTrainers.map((trainer) => (
              <div
                key={trainer.id}
                className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-brand/50 hover:shadow-md"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <h2 className="text-lg font-bold text-ink">
                          {trainer.name}
                        </h2>
                        <span className="inline-flex items-center gap-1 rounded-full bg-teal-50 px-2 py-0.5 text-[11px] font-semibold text-brand">
                          <ShieldCheck className="h-3 w-3" />
                          已通過審核
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-muted">
                        主打課程：{trainer.specialties.join(" / ")}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-lg font-bold text-brand">
                        NT$ {trainer.sessionFeeTwd.toLocaleString()}
                      </p>
                      <p className="text-[11px] text-muted">
                        {trainer.sessionDurationMinutes} 分鐘 / 堂
                      </p>
                    </div>
                  </div>
                  <p className="mt-3 line-clamp-2 text-sm text-slate-600">
                    {trainer.bio}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    handleOpenTrainerDetail(
                      trainer.id,
                      `${trainer.name}｜${trainer.specialties[0] ?? "一對一"}一對一指導`,
                    )
                  }
                  className="mt-4 w-full rounded-xl border border-brand bg-teal-50/40 px-4 py-2.5 text-sm font-semibold text-brand transition hover:bg-brand hover:text-white"
                >
                  查看詳細內容與購買課程
                </button>
              </div>
            ))
          )}
        </section>
      )}

      {/* 個人行事曆（同步顯示已購買／預約課程） */}
      <StudentScheduleCalendar
        bookings={myBookings}
        workoutPlans={myPublishedWorkouts}
        title="我的個人上課行事曆"
      />

      {/* 購買紀錄 */}
      <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex items-center gap-2">
          <Receipt className="h-5 w-5 text-brand" />
          <h2 className="text-base font-bold text-ink">
            課程購買紀錄（{myPayments.length}）
          </h2>
        </div>

        <div className="space-y-2.5">
          {myPayments.map((pay) => {
            const bk = myBookings.find((b) => b.id === pay.bookingId);
            return (
              <div
                key={pay.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-100 bg-slate-50/70 px-4 py-3 text-xs"
              >
                <div>
                  <p className="font-bold text-ink">
                    {bk?.courseTitle ?? "一對一教練課程"}（{bk?.trainerName ?? "教練"}）
                  </p>
                  <p className="mt-0.5 text-muted">
                    購買時間：{formatTaipeiDateTime(pay.paidAtIso)} · 上課時間：
                    {bk ? formatTaipeiDateTime(bk.startsAtIso) : "—"}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-sm font-bold text-ink">
                    NT$ {pay.amountTwd.toLocaleString()} {pay.currency}
                  </p>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                      pay.status === "succeeded"
                        ? "bg-teal-50 text-teal-800"
                        : "bg-slate-200 text-slate-700"
                    }`}
                  >
                    {pay.status === "succeeded" ? "付款成功" : "已退款"}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* 預約紀錄與取消／改期申請 */}
      <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex items-center gap-2">
          <Calendar className="h-5 w-5 text-brand" />
          <h2 className="text-base font-bold text-ink">
            預約紀錄與取消／改期申請（{PLATFORM_TIMEZONE}）
          </h2>
        </div>

        <div className="space-y-3">
          {myBookings.map((bk) => (
            <div
              key={bk.id}
              className="rounded-xl border border-slate-100 bg-slate-50/70 p-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <p className="font-semibold text-ink">{bk.courseTitle}</p>
                    <span className="rounded-full bg-white px-2.5 py-0.5 text-xs font-semibold text-slate-700 shadow-sm">
                      {STATUS_LABELS[bk.status] ?? bk.status}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-muted">
                    教練：{bk.trainerName} · 時間：
                    {formatTaipeiDateTime(bk.startsAtIso)}（{bk.durationMinutes}{" "}
                    分鐘 · {bk.timezone}）· 費用：NT$ {bk.feeTwd.toLocaleString()}
                  </p>
                </div>

                {bk.status === "confirmed" &&
                (!bk.changeRequest || bk.changeRequest.status !== "pending") ? (
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setActiveChangeBookingId(bk.id);
                        setChangeType("reschedule");
                      }}
                      className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
                    >
                      申請改期
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setActiveChangeBookingId(bk.id);
                        setChangeType("cancel");
                      }}
                      className="rounded-lg border border-red-200 bg-white px-3 py-1.5 text-xs font-medium text-red-700 hover:bg-red-50"
                    >
                      申請取消
                    </button>
                  </div>
                ) : null}
              </div>

              {bk.changeRequest ? (
                <div className="mt-3 rounded-lg bg-white p-3 text-xs">
                  <p className="font-semibold text-slate-800">
                    {bk.changeRequest.type === "cancel" ? "取消申請" : "改期申請"}
                    （狀態：
                    {bk.changeRequest.status === "pending"
                      ? "待教練審核"
                      : bk.changeRequest.status === "approved"
                        ? "教練已同意"
                        : "教練已拒絕"}
                    ）
                  </p>
                  {bk.changeRequest.requestedStartsAtIso ? (
                    <p className="mt-1 text-muted">
                      期望改期時段：
                      {formatTaipeiDateTime(bk.changeRequest.requestedStartsAtIso)}
                    </p>
                  ) : null}
                  <p className="mt-1 text-muted">
                    學員說明：{bk.changeRequest.studentReason}
                  </p>
                  {bk.changeRequest.decisionReason ? (
                    <p className="mt-1 text-amber-800">
                      教練回覆：{bk.changeRequest.decisionReason}
                    </p>
                  ) : null}
                </div>
              ) : null}

              {activeChangeBookingId === bk.id ? (
                <div className="mt-3 space-y-3 rounded-xl border border-teal-200 bg-white p-4">
                  <p className="text-xs font-bold text-ink">
                    {changeType === "cancel" ? "提出取消預約申請" : "提出改期申請"}
                  </p>
                  {changeType === "reschedule" ? (
                    <label className="block text-xs font-medium text-slate-700">
                      選擇新時段
                      <select
                        value={rescheduleSlotIso}
                        onChange={(e) => setRescheduleSlotIso(e.target.value)}
                        className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-xs"
                      >
                        <option value="">請選擇可預約時段</option>
                        {rescheduleSlots.map((slot) => (
                          <option key={slot.slotKey} value={slot.startsAtIso}>
                            {slot.date} {slot.startTime}–{slot.endTime} (
                            {slot.timezone})
                          </option>
                        ))}
                      </select>
                    </label>
                  ) : null}
                  <label className="block text-xs font-medium text-slate-700">
                    申請原因 *
                    <input
                      type="text"
                      value={changeReason}
                      onChange={(e) => setChangeReason(e.target.value)}
                      placeholder="請簡述取消或改期原因"
                      className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-xs"
                    />
                  </label>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={handleSubmitChange}
                      className="rounded-lg bg-brand px-3 py-1.5 text-xs font-semibold text-white"
                    >
                      送出申請
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveChangeBookingId(null)}
                      className="rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-medium text-slate-700"
                    >
                      關閉
                    </button>
                  </div>
                </div>
              ) : null}
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

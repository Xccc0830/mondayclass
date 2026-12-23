"use client";

import { useMemo, useState, type FormEvent } from "react";
import { CalendarClock, CalendarOff, Check, X } from "lucide-react";
import { usePlatformStore } from "@/lib/demo/platform-store";
import {
  formatTaipeiDateTime,
  PLATFORM_TIMEZONE,
} from "@/lib/domain/booking-schedule";

const WEEKDAYS = ["週日", "週一", "週二", "週三", "週四", "週五", "週六"];

export default function TrainerSchedulePage() {
  const {
    state,
    addAvailabilityRule,
    addScheduleException,
    decideBookingChangeRequest,
  } = usePlatformStore();

  const [dayOfWeek, setDayOfWeek] = useState(1);
  const [startTime, setStartTime] = useState("09:00");
  const [endTime, setEndTime] = useState("12:00");
  const [effectiveFrom, setEffectiveFrom] = useState("2026-12-23");
  const [effectiveTo, setEffectiveTo] = useState("2027-01-31");

  const [excDate, setExcDate] = useState("2026-12-25");
  const [excStart, setExcStart] = useState("10:00");
  const [excEnd, setExcEnd] = useState("12:00");
  const [excReason, setExcReason] = useState("個人休假");

  const [decisionReasons, setDecisionReasons] = useState<Record<string, string>>(
    {},
  );
  const [banner, setBanner] = useState<{ ok: boolean; text: string } | null>(
    null,
  );

  const myRules = useMemo(
    () =>
      state.availabilityRules.filter(
        (r) => r.trainerId === state.currentTrainerId,
      ),
    [state.availabilityRules, state.currentTrainerId],
  );

  const myExceptions = useMemo(
    () =>
      state.scheduleExceptions.filter(
        (e) => e.trainerId === state.currentTrainerId,
      ),
    [state.scheduleExceptions, state.currentTrainerId],
  );

  const myBookings = useMemo(
    () => state.bookings.filter((b) => b.trainerId === state.currentTrainerId),
    [state.bookings, state.currentTrainerId],
  );

  const handleAddRule = (e: FormEvent) => {
    e.preventDefault();
    const res = addAvailabilityRule({
      dayOfWeek,
      startTime,
      endTime,
      effectiveFrom,
      effectiveTo,
    });
    setBanner({ ok: res.ok, text: res.message });
  };

  const handleAddException = (e: FormEvent) => {
    e.preventDefault();
    const res = addScheduleException({
      startsAtIso: `${excDate}T${excStart}:00+08:00`,
      endsAtIso: `${excDate}T${excEnd}:00+08:00`,
      reason: excReason,
    });
    setBanner({ ok: res.ok, text: res.message });
  };

  const handleDecision = (
    bookingId: string,
    decision: "approved" | "rejected",
  ) => {
    const res = decideBookingChangeRequest({
      bookingId,
      decision,
      decisionReason: decisionReasons[bookingId] ?? "",
    });
    setBanner({ ok: res.ok, text: res.message });
  };

  return (
    <div className="space-y-6">
      <header>
        <p className="text-sm font-semibold text-brand">US-06 · 教練專區</p>
        <h1 className="mt-1 text-2xl font-bold text-ink">
          排程管理與請假／調課處理
        </h1>
        <p className="mt-1 text-sm text-muted">
          時段統一以 {PLATFORM_TIMEZONE} 儲存與顯示；修改開放規則不會影響既有預約。
        </p>
      </header>

      {banner ? (
        <div
          className={`rounded-xl px-4 py-3 text-sm font-medium ${
            banner.ok ? "bg-teal-50 text-teal-900" : "bg-red-50 text-red-700"
          }`}
        >
          {banner.text}
        </div>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-2">
        {/* 每週固定開放規則 */}
        <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center gap-2">
            <CalendarClock className="h-5 w-5 text-brand" />
            <h2 className="text-base font-bold text-ink">
              批次設定每週可預約時段
            </h2>
          </div>

          <form onSubmit={handleAddRule} className="grid gap-3 sm:grid-cols-3">
            <label className="block text-xs font-medium text-slate-700">
              星期
              <select
                value={dayOfWeek}
                onChange={(e) => setDayOfWeek(Number(e.target.value))}
                className="mt-1 w-full rounded-lg border border-slate-200 px-2.5 py-2 text-sm"
              >
                {WEEKDAYS.map((label, idx) => (
                  <option key={label} value={idx}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
            <label className="block text-xs font-medium text-slate-700">
              開始時間
              <input
                type="time"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-200 px-2.5 py-2 text-sm"
              />
            </label>
            <label className="block text-xs font-medium text-slate-700">
              結束時間
              <input
                type="time"
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-200 px-2.5 py-2 text-sm"
              />
            </label>
            <label className="block text-xs font-medium text-slate-700">
              適用起始日
              <input
                type="date"
                value={effectiveFrom}
                onChange={(e) => setEffectiveFrom(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-200 px-2.5 py-2 text-sm"
              />
            </label>
            <label className="block text-xs font-medium text-slate-700">
              適用結束日
              <input
                type="date"
                value={effectiveTo}
                onChange={(e) => setEffectiveTo(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-200 px-2.5 py-2 text-sm"
              />
            </label>
            <div className="flex items-end">
              <button
                type="submit"
                className="w-full rounded-lg bg-brand px-3 py-2 text-sm font-semibold text-white hover:opacity-95"
              >
                新增規則
              </button>
            </div>
          </form>

          <ul className="space-y-2 text-xs">
            {myRules.map((r) => (
              <li
                key={r.id}
                className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2"
              >
                <span className="font-semibold text-ink">
                  {WEEKDAYS[r.dayOfWeek]} {r.startTime}–{r.endTime}
                </span>
                <span className="text-muted">
                  {r.effectiveFrom} ~ {r.effectiveTo}（{r.timezone}）
                </span>
              </li>
            ))}
          </ul>
        </section>

        {/* 例外不可預約時段 */}
        <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center gap-2">
            <CalendarOff className="h-5 w-5 text-brand" />
            <h2 className="text-base font-bold text-ink">
              新增例外不可預約時段
            </h2>
          </div>

          <form onSubmit={handleAddException} className="grid gap-3 sm:grid-cols-2">
            <label className="block text-xs font-medium text-slate-700">
              日期
              <input
                type="date"
                value={excDate}
                onChange={(e) => setExcDate(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-200 px-2.5 py-2 text-sm"
              />
            </label>
            <label className="block text-xs font-medium text-slate-700">
              原因說明
              <input
                type="text"
                value={excReason}
                onChange={(e) => setExcReason(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-200 px-2.5 py-2 text-sm"
              />
            </label>
            <label className="block text-xs font-medium text-slate-700">
              開始時間
              <input
                type="time"
                value={excStart}
                onChange={(e) => setExcStart(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-200 px-2.5 py-2 text-sm"
              />
            </label>
            <label className="block text-xs font-medium text-slate-700">
              結束時間
              <input
                type="time"
                value={excEnd}
                onChange={(e) => setExcEnd(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-200 px-2.5 py-2 text-sm"
              />
            </label>
            <button
              type="submit"
              className="rounded-lg bg-ink px-4 py-2 text-sm font-semibold text-white hover:opacity-95 sm:col-span-2"
            >
              封鎖此時段
            </button>
          </form>

          <ul className="space-y-2 text-xs">
            {myExceptions.map((ex) => (
              <li
                key={ex.id}
                className="flex items-center justify-between rounded-lg bg-amber-50/70 px-3 py-2 text-amber-950"
              >
                <span className="font-semibold">{ex.reason}</span>
                <span>
                  {formatTaipeiDateTime(ex.startsAtIso)} ~{" "}
                  {ex.endsAtIso.slice(11, 16)}
                </span>
              </li>
            ))}
          </ul>
        </section>
      </div>

      {/* 學員取消 / 改期申請審核 */}
      <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="text-base font-bold text-ink">
          學員預約與調課／取消申請處理
        </h2>

        <div className="space-y-3">
          {myBookings.map((bk) => (
            <div
              key={bk.id}
              className="rounded-xl border border-slate-100 bg-slate-50/70 p-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="font-semibold text-ink">
                    {bk.studentName} · {bk.courseTitle}
                  </p>
                  <p className="text-xs text-muted">
                    原定時間：{formatTaipeiDateTime(bk.startsAtIso)}（
                    {bk.durationMinutes} 分鐘 · {bk.timezone}）· 狀態：
                    {bk.status}
                  </p>
                </div>
              </div>

              {bk.changeRequest ? (
                <div className="mt-3 space-y-2 rounded-xl border border-slate-200 bg-white p-3 text-xs">
                  <p className="font-bold text-ink">
                    {bk.changeRequest.type === "cancel" ? "取消申請" : "改期申請"}
                    （目前狀態：
                    {bk.changeRequest.status === "pending"
                      ? "待處理"
                      : bk.changeRequest.status === "approved"
                        ? "已同意"
                        : "已拒絕"}
                    ）
                  </p>
                  {bk.changeRequest.requestedStartsAtIso ? (
                    <p className="text-brand">
                      希望改期至：
                      {formatTaipeiDateTime(bk.changeRequest.requestedStartsAtIso)}
                    </p>
                  ) : null}
                  <p className="text-muted">
                    學員說明：{bk.changeRequest.studentReason}
                  </p>

                  {bk.changeRequest.status === "pending" ? (
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <input
                        type="text"
                        value={decisionReasons[bk.id] ?? ""}
                        onChange={(e) =>
                          setDecisionReasons((prev) => ({
                            ...prev,
                            [bk.id]: e.target.value,
                          }))
                        }
                        placeholder="選填處理說明（拒絕時建議填寫原因）"
                        className="flex-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs"
                      />
                      <button
                        type="button"
                        onClick={() => handleDecision(bk.id, "approved")}
                        className="inline-flex items-center gap-1 rounded-lg bg-brand px-3 py-1.5 text-xs font-semibold text-white"
                      >
                        <Check className="h-3.5 w-3.5" />
                        同意
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDecision(bk.id, "rejected")}
                        className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-700"
                      >
                        <X className="h-3.5 w-3.5" />
                        拒絕
                      </button>
                    </div>
                  ) : bk.changeRequest.decisionReason ? (
                    <p className="text-slate-700">
                      處理回覆：{bk.changeRequest.decisionReason}
                    </p>
                  ) : null}
                </div>
              ) : null}
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

"use client";

import { useState, useTransition } from "react";
import {
  createBookingAction,
  requestBookingChangeAction,
} from "@/actions/platform/platformActions";
import {
  formatBookingDateTime,
  isSlotAvailableForBooking,
} from "@/lib/domain/booking";
import {
  PLATFORM_TIMEZONE,
  type BookingRecord,
  type TrainerProfileSummary,
} from "@/types/platform";

interface TrainerBookingWorkspaceProps {
  demoMode: boolean;
  trainers: TrainerProfileSummary[];
  initialBookings: BookingRecord[];
}

const statusLabels: Record<BookingRecord["status"], string> = {
  pending: "待確認",
  confirmed: "已確認",
  completed: "已完成",
  cancelled: "已取消",
  rejected: "遭拒絕",
};

export function TrainerBookingWorkspace({
  demoMode,
  trainers,
  initialBookings,
}: TrainerBookingWorkspaceProps) {
  const [specialtyFilter, setSpecialtyFilter] = useState("全部");
  const [bookings, setBookings] = useState<BookingRecord[]>(initialBookings);
  const [rescheduleTargetId, setRescheduleTargetId] = useState<string | null>(
    null,
  );
  const [rescheduleDateTime, setRescheduleDateTime] = useState("");
  const [rescheduleReason, setRescheduleReason] = useState("");
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  // 僅顯示已通過審核且公開的教練（US-03 / US-07）
  const publicTrainers = trainers.filter(
    (trainer) => trainer.isPublic && trainer.reviewStatus === "approved",
  );
  const specialties = [
    "全部",
    ...Array.from(new Set(publicTrainers.map((t) => t.specialty))),
  ];
  const filteredTrainers =
    specialtyFilter === "全部"
      ? publicTrainers
      : publicTrainers.filter((t) => t.specialty === specialtyFilter);

  function handleBook(trainer: TrainerProfileSummary, slotIso: string) {
    setNotice(null);
    setError(null);
    const endAt = new Date(
      Date.parse(slotIso) + trainer.sessionDurationMinutes * 60_000,
    ).toISOString();

    const trainerBookings = bookings.filter(
      (b) => b.trainerId === trainer.userId,
    );
    if (!isSlotAvailableForBooking({ startAt: slotIso, endAt }, trainerBookings)) {
      setError("此時段已被其他預約占用或不可用，請選擇其他空檔。");
      return;
    }

    if (demoMode) {
      const newBooking: BookingRecord = {
        id: `bk-${Date.now()}`,
        trainerId: trainer.userId,
        trainerName: trainer.displayName,
        studentId: "demo-student",
        courseTitle: `${trainer.specialty} 一對一指導`,
        startAt: slotIso,
        endAt,
        timezone: PLATFORM_TIMEZONE,
        priceAmount: trainer.hourlyRate,
        currency: trainer.currency,
        status: "pending",
        changeRequestType: null,
        requestedStartAt: null,
        requestedEndAt: null,
        requestStatus: null,
        requestReason: null,
      };
      setBookings((prev) => [newBooking, ...prev]);
      setNotice(
        `已送出預約：${trainer.displayName}（${formatBookingDateTime(slotIso)}）。`,
      );
      return;
    }

    startTransition(async () => {
      const res = await createBookingAction({
        trainerId: trainer.userId,
        startAtIso: slotIso,
      });
      if (!res.success || !res.data) {
        setError(res.message);
        return;
      }
      setBookings((prev) => [res.data!, ...prev]);
      setNotice(
        `已送出預約：${trainer.displayName}（${formatBookingDateTime(slotIso)}）。`,
      );
    });
  }

  function handleRequestCancel(bookingId: string) {
    setNotice(null);
    setError(null);
    if (demoMode) {
      setBookings((prev) =>
        prev.map((item) =>
          item.id === bookingId
            ? {
                ...item,
                changeRequestType: "cancel",
                requestStatus: "pending",
              }
            : item,
        ),
      );
      setNotice("已送出取消申請，待教練審核處理。");
      return;
    }

    startTransition(async () => {
      const res = await requestBookingChangeAction({
        bookingId,
        type: "cancel",
      });
      if (!res.success) {
        setError(res.message);
        return;
      }
      setBookings((prev) =>
        prev.map((item) =>
          item.id === bookingId
            ? {
                ...item,
                changeRequestType: "cancel",
                requestStatus: "pending",
              }
            : item,
        ),
      );
      setNotice(res.message);
    });
  }

  function handleSubmitReschedule(bookingId: string) {
    setNotice(null);
    setError(null);
    if (!rescheduleDateTime) {
      setError("請選擇希望改期的新日期與時間。");
      return;
    }
    const iso = new Date(`${rescheduleDateTime}:00+08:00`).toISOString();

    if (demoMode) {
      setBookings((prev) =>
        prev.map((item) =>
          item.id === bookingId
            ? {
                ...item,
                changeRequestType: "reschedule",
                requestedStartAt: iso,
                requestStatus: "pending",
                requestReason: rescheduleReason.trim() || null,
              }
            : item,
        ),
      );
      setRescheduleTargetId(null);
      setRescheduleDateTime("");
      setRescheduleReason("");
      setNotice("已送出改期申請，待教練審核處理。");
      return;
    }

    startTransition(async () => {
      const res = await requestBookingChangeAction({
        bookingId,
        type: "reschedule",
        requestedStartAt: iso,
        reason: rescheduleReason,
      });
      if (!res.success) {
        setError(res.message);
        return;
      }
      setBookings((prev) =>
        prev.map((item) =>
          item.id === bookingId
            ? {
                ...item,
                changeRequestType: "reschedule",
                requestedStartAt: iso,
                requestStatus: "pending",
                requestReason: rescheduleReason.trim() || null,
              }
            : item,
        ),
      );
      setRescheduleTargetId(null);
      setRescheduleDateTime("");
      setRescheduleReason("");
      setNotice(res.message);
    });
  }

  return (
    <div className="space-y-6">
      {demoMode ? (
        <aside
          className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950"
          role="status"
        >
          <strong>本機展示模式（US-03）</strong>：僅顯示已通過資格審核且公開的教練，時區統一為 {PLATFORM_TIMEZONE}。
        </aside>
      ) : null}

      {notice ? (
        <p className="rounded-lg bg-teal-50 p-3 text-sm text-brand" role="status">
          {notice}
        </p>
      ) : null}
      {error ? (
        <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700" role="alert">
          {error}
        </p>
      ) : null}

      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-bold text-ink">可預約教練清單</h2>
          <div className="flex flex-wrap gap-2">
            {specialties.map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => setSpecialtyFilter(item)}
                className={
                  specialtyFilter === item
                    ? "rounded-full bg-brand px-3 py-1 text-xs font-semibold text-white"
                    : "rounded-full border border-slate-300 bg-white px-3 py-1 text-xs font-medium text-ink hover:bg-slate-50"
                }
              >
                {item}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-5 grid gap-4 md:grid-cols-2">
          {filteredTrainers.length === 0 ? (
            <p className="text-sm text-muted">目前尚無已通過審核的公開教練。</p>
          ) : (
            filteredTrainers.map((trainer) => (
              <article
                key={trainer.userId}
                className="rounded-xl border border-slate-200 p-4"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-base font-bold text-ink">
                      {trainer.displayName}
                    </h3>
                    <p className="text-xs font-medium text-brand">
                      {trainer.specialty}
                    </p>
                  </div>
                  <span className="rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-semibold text-ink">
                    {trainer.currency} {trainer.hourlyRate.toLocaleString()} /{" "}
                    {trainer.sessionDurationMinutes} 分鐘
                  </span>
                </div>
                {trainer.bio ? (
                  <p className="mt-2 text-sm text-muted">{trainer.bio}</p>
                ) : null}

                <div className="mt-4">
                  <p className="text-xs font-medium text-muted">可預約時段</p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {trainer.availableSlots.length === 0 ? (
                      <span className="text-xs text-muted">近期尚無可預約空檔</span>
                    ) : (
                      trainer.availableSlots.map((slotIso) => (
                        <button
                          key={slotIso}
                          type="button"
                          disabled={isPending}
                          onClick={() => handleBook(trainer, slotIso)}
                          className="rounded-lg border border-brand px-3 py-1.5 text-xs font-semibold text-brand transition hover:bg-teal-50 disabled:opacity-50"
                        >
                          預約 {formatBookingDateTime(slotIso)}
                        </button>
                      ))
                    )}
                  </div>
                </div>
              </article>
            ))
          )}
        </div>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="text-lg font-bold text-ink">我的課程預約紀錄</h2>
        <div className="mt-4 space-y-3">
          {bookings.length === 0 ? (
            <p className="text-sm text-muted">目前尚無預約紀錄。</p>
          ) : (
            bookings.map((booking) => (
              <div
                key={booking.id}
                className="rounded-xl border border-slate-200 p-4 text-sm"
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="font-semibold text-ink">
                      {booking.courseTitle} — {booking.trainerName}
                    </p>
                    <p className="text-xs text-muted">
                      {formatBookingDateTime(booking.startAt, booking.timezone)} ·{" "}
                      {booking.currency} {booking.priceAmount.toLocaleString()}
                    </p>
                    <p className="mt-1 text-xs font-medium text-brand">
                      狀態：{statusLabels[booking.status]}
                      {booking.requestStatus === "pending"
                        ? `（${booking.changeRequestType === "cancel" ? "取消申請" : "改期申請"}待處理）`
                        : booking.requestStatus === "rejected"
                          ? `（申請遭拒：${booking.requestReason ?? "教練未提供原因"}）`
                          : ""}
                    </p>
                  </div>
                  {booking.status !== "cancelled" &&
                  booking.status !== "rejected" &&
                  booking.status !== "completed" &&
                  booking.requestStatus !== "pending" ? (
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        disabled={isPending}
                        onClick={() =>
                          setRescheduleTargetId(
                            rescheduleTargetId === booking.id
                              ? null
                              : booking.id,
                          )
                        }
                        className="rounded-lg border border-brand px-3 py-1.5 text-xs font-medium text-brand hover:bg-teal-50 disabled:opacity-50"
                      >
                        申請改期
                      </button>
                      <button
                        type="button"
                        disabled={isPending}
                        onClick={() => handleRequestCancel(booking.id)}
                        className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-ink hover:bg-slate-50 disabled:opacity-50"
                      >
                        申請取消
                      </button>
                    </div>
                  ) : null}
                </div>

                {rescheduleTargetId === booking.id ? (
                  <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
                    <input
                      type="datetime-local"
                      className="form-input w-56 text-xs"
                      value={rescheduleDateTime}
                      onChange={(event) =>
                        setRescheduleDateTime(event.target.value)
                      }
                    />
                    <input
                      className="form-input flex-1 text-xs"
                      placeholder="改期原因（選填）"
                      value={rescheduleReason}
                      onChange={(event) => setRescheduleReason(event.target.value)}
                    />
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() => handleSubmitReschedule(booking.id)}
                      className="rounded-lg bg-brand px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-50"
                    >
                      送出改期申請
                    </button>
                  </div>
                ) : null}
              </div>
            ))
          )}
        </div>
      </section>
    </div>
  );
}

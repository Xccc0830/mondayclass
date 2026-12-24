"use client";

import { useState } from "react";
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
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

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
    setNotice(`已送出預約：${trainer.displayName}（${formatBookingDateTime(slotIso)}）。`);
  }

  function handleRequestCancel(bookingId: string) {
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
          {filteredTrainers.map((trainer) => (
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
                  {trainer.availableSlots.map((slotIso) => (
                    <button
                      key={slotIso}
                      type="button"
                      onClick={() => handleBook(trainer, slotIso)}
                      className="rounded-lg border border-brand px-3 py-1.5 text-xs font-semibold text-brand transition hover:bg-teal-50"
                    >
                      預約 {formatBookingDateTime(slotIso)}
                    </button>
                  ))}
                </div>
              </div>
            </article>
          ))}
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
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 p-4 text-sm"
              >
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
                      : ""}
                  </p>
                </div>
                {booking.status !== "cancelled" &&
                booking.status !== "rejected" &&
                booking.requestStatus !== "pending" ? (
                  <button
                    type="button"
                    onClick={() => handleRequestCancel(booking.id)}
                    className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-ink hover:bg-slate-50"
                  >
                    申請取消
                  </button>
                ) : null}
              </div>
            ))
          )}
        </div>
      </section>
    </div>
  );
}

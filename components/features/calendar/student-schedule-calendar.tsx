"use client";

import { useMemo, useState } from "react";
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight, Clock, Dumbbell } from "lucide-react";
import { formatTaipeiDateTime, PLATFORM_TIMEZONE } from "@/lib/domain/booking-schedule";
import type { BookingRecord, WorkoutPlan } from "@/types/platform";

interface StudentScheduleCalendarProps {
  bookings: readonly BookingRecord[];
  workoutPlans: readonly WorkoutPlan[];
  title?: string;
}

function toTaipeiDateKey(iso: string): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: PLATFORM_TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date(iso));
  const y = parts.find((p) => p.type === "year")?.value ?? "2026";
  const m = parts.find((p) => p.type === "month")?.value ?? "12";
  const d = parts.find((p) => p.type === "day")?.value ?? "01";
  return `${y}-${m}-${d}`;
}

export function StudentScheduleCalendar({
  bookings,
  workoutPlans,
  title = "我的課程與訓練行事曆",
}: StudentScheduleCalendarProps) {
  const [year, setYear] = useState(2026);
  const [month, setMonth] = useState(12); // 1-12
  const [selectedDate, setSelectedDate] = useState("2026-12-23");

  const activeBookings = useMemo(
    () =>
      bookings.filter(
        (b) => b.status !== "cancelled" && b.status !== "rejected",
      ),
    [bookings],
  );

  const daysInMonth = useMemo(
    () => new Date(year, month, 0).getDate(),
    [year, month],
  );
  const firstDayOfWeek = useMemo(
    () => new Date(`${year}-${String(month).padStart(2, "0")}-01T12:00:00+08:00`).getUTCDay(),
    [year, month],
  );

  const eventsByDate = useMemo(() => {
    const map = new Map<
      string,
      { bookings: BookingRecord[]; workouts: WorkoutPlan[] }
    >();

    for (const bk of activeBookings) {
      const key = toTaipeiDateKey(bk.startsAtIso);
      const cur = map.get(key) ?? { bookings: [], workouts: [] };
      cur.bookings.push(bk);
      map.set(key, cur);
    }

    for (const wp of workoutPlans) {
      const key = wp.applicableDate;
      const cur = map.get(key) ?? { bookings: [], workouts: [] };
      cur.workouts.push(wp);
      map.set(key, cur);
    }

    return map;
  }, [activeBookings, workoutPlans]);

  const selectedEvents = eventsByDate.get(selectedDate) ?? {
    bookings: [],
    workouts: [],
  };

  const handlePrevMonth = () => {
    if (month === 1) {
      setYear((y) => y - 1);
      setMonth(12);
    } else {
      setMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (month === 12) {
      setYear((y) => y + 1);
      setMonth(1);
    } else {
      setMonth((m) => m + 1);
    }
  };

  const cells: Array<number | null> = [
    ...Array.from({ length: firstDayOfWeek }, () => null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ];

  return (
    <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <CalendarIcon className="h-5 w-5 text-brand" />
          <h2 className="text-base font-bold text-ink">
            {title}（{PLATFORM_TIMEZONE}）
          </h2>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handlePrevMonth}
            className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-50"
            aria-label="上個月"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <span className="min-w-[100px] text-center text-sm font-bold text-ink">
            {year} 年 {month} 月
          </span>
          <button
            type="button"
            onClick={handleNextMonth}
            className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-50"
            aria-label="下個月"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-semibold text-muted">
            {["日", "一", "二", "三", "四", "五", "六"].map((d) => (
              <div key={d} className="py-1.5">
                {d}
              </div>
            ))}
          </div>
          <div className="grid grid-cols-7 gap-1">
            {cells.map((day, idx) => {
              if (day === null) {
                return <div key={`empty-${idx}`} className="h-16 rounded-lg bg-slate-50/40" />;
              }
              const dateKey = `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
              const ev = eventsByDate.get(dateKey);
              const isSelected = selectedDate === dateKey;
              const bookingCount = ev?.bookings.length ?? 0;
              const workoutCount = ev?.workouts.length ?? 0;

              return (
                <button
                  key={dateKey}
                  type="button"
                  onClick={() => setSelectedDate(dateKey)}
                  className={`flex h-16 flex-col items-start justify-between rounded-xl border p-1.5 text-left transition ${
                    isSelected
                      ? "border-brand bg-teal-50/70 shadow-sm"
                      : "border-slate-100 bg-white hover:bg-slate-50"
                  }`}
                >
                  <span
                    className={`text-xs font-bold ${
                      isSelected ? "text-brand" : "text-ink"
                    }`}
                  >
                    {day}
                  </span>
                  <div className="flex w-full flex-col gap-0.5">
                    {bookingCount > 0 ? (
                      <span className="truncate rounded bg-brand px-1 py-0.5 text-[10px] font-medium text-white">
                        課程 {bookingCount}
                      </span>
                    ) : null}
                    {workoutCount > 0 ? (
                      <span className="truncate rounded bg-amber-100 px-1 py-0.5 text-[10px] font-medium text-amber-900">
                        課表 {workoutCount}
                      </span>
                    ) : null}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* 選定日期詳細行程 */}
        <div className="space-y-3 rounded-xl border border-slate-100 bg-slate-50/70 p-4">
          <h3 className="text-sm font-bold text-ink">
            {selectedDate} 課程與訓練安排
          </h3>

          {selectedEvents.bookings.length === 0 &&
          selectedEvents.workouts.length === 0 ? (
            <p className="text-xs text-muted">
              這天尚無預約課程或排定課表。
            </p>
          ) : (
            <div className="space-y-2.5">
              {selectedEvents.bookings.map((bk) => (
                <div
                  key={bk.id}
                  className="rounded-lg border border-teal-200 bg-white p-3 text-xs"
                >
                  <div className="flex items-center gap-1.5 font-bold text-brand">
                    <Clock className="h-3.5 w-3.5" />
                    <span>{bk.courseTitle}</span>
                  </div>
                  <p className="mt-1 text-slate-700">
                    時間：{formatTaipeiDateTime(bk.startsAtIso)}（{bk.durationMinutes} 分鐘）
                  </p>
                  <p className="text-muted">教練：{bk.trainerName}</p>
                </div>
              ))}

              {selectedEvents.workouts.map((wp) => (
                <div
                  key={wp.id}
                  className="rounded-lg border border-amber-200 bg-white p-3 text-xs"
                >
                  <div className="flex items-center gap-1.5 font-bold text-amber-900">
                    <Dumbbell className="h-3.5 w-3.5" />
                    <span>{wp.title}</span>
                  </div>
                  <p className="mt-1 text-muted">
                    指導教練：{wp.trainerName} · 共 {wp.exercises.length} 個動作
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

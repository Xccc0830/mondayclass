"use client";

import { useState, type FormEvent } from "react";
import {
  calculatePlatformAnalytics,
  validateAnalyticsDateRange,
  type PlatformAnalyticsResult,
} from "@/lib/domain/analytics";
import type {
  BookingRecord,
  PaymentTransactionRecord,
  TrainerProfileSummary,
} from "@/types/platform";

interface AnalyticsDashboardProps {
  demoMode: boolean;
  defaultStartDate: string;
  defaultEndDate: string;
  bookings: BookingRecord[];
  checkinActivityStudentIds: Array<{ studentId: string; recordDate: string }>;
  trainers: TrainerProfileSummary[];
  payments: PaymentTransactionRecord[];
}

export function AnalyticsDashboard({
  demoMode,
  defaultStartDate,
  defaultEndDate,
  bookings,
  checkinActivityStudentIds,
  trainers,
  payments,
}: AnalyticsDashboardProps) {
  const [startDate, setStartDate] = useState(defaultStartDate);
  const [endDate, setEndDate] = useState(defaultEndDate);
  const [error, setError] = useState<string | null>(null);
  const [metrics, setMetrics] = useState<PlatformAnalyticsResult>(() =>
    calculatePlatformAnalytics({
      startDate: defaultStartDate,
      endDate: defaultEndDate,
      bookings,
      checkinActivityStudentIds,
      trainers,
      payments,
    }),
  );

  function handleQuery(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    const range = validateAnalyticsDateRange(startDate, endDate);
    if (!range.success) {
      setError(range.message);
      return;
    }
    setMetrics(
      calculatePlatformAnalytics({
        startDate: range.value.startDate,
        endDate: range.value.endDate,
        bookings,
        checkinActivityStudentIds,
        trainers,
        payments,
      }),
    );
  }

  const cards = [
    { label: "預約總數（不含取消／拒絕）", value: `${metrics.totalBookings}` },
    { label: "完成課程數", value: `${metrics.completedLessons}` },
    { label: "活躍學員數（去重）", value: `${metrics.activeStudents}` },
    {
      label: "公開且通過審核教練數（去重）",
      value: `${metrics.approvedPublicTrainers}`,
    },
    {
      label: `未退款總交易額（${metrics.currency}）`,
      value: `${metrics.currency} ${metrics.grossTransactionAmount.toLocaleString()}`,
    },
    {
      label: `平台抽成金額快照（${metrics.currency}）`,
      value: `${metrics.currency} ${metrics.platformCommissionAmount.toLocaleString()}`,
    },
  ];

  return (
    <div className="space-y-6">
      {demoMode ? (
        <aside
          className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950"
          role="status"
        >
          <strong>本機展示模式（US-08）</strong>：統計期間依據平台時區 {metrics.timezone} 解讀，幣別統一為 {metrics.currency}。
        </aside>
      ) : null}

      <form
        onSubmit={handleQuery}
        className="flex flex-wrap items-end gap-3 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
      >
        <label className="text-sm font-medium text-ink">
          開始日期
          <input
            type="date"
            className="form-input mt-1"
            value={startDate}
            onChange={(event) => setStartDate(event.target.value)}
          />
        </label>
        <label className="text-sm font-medium text-ink">
          結束日期
          <input
            type="date"
            className="form-input mt-1"
            value={endDate}
            onChange={(event) => setEndDate(event.target.value)}
          />
        </label>
        <button
          type="submit"
          className="rounded-lg bg-brand px-5 py-2.5 text-sm font-semibold text-white hover:bg-teal-800"
        >
          查詢統計
        </button>
      </form>

      {error ? (
        <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700" role="alert">
          {error}
        </p>
      ) : null}

      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {cards.map((card) => (
          <div
            key={card.label}
            className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
          >
            <p className="text-xs font-medium text-muted">{card.label}</p>
            <p className="mt-2 text-3xl font-bold tracking-tight text-ink">
              {card.value}
            </p>
            <p className="mt-2 text-xs text-muted">
              統計區間：{metrics.startDate} ～ {metrics.endDate}（
              {metrics.timezone}）
            </p>
          </div>
        ))}
      </section>
    </div>
  );
}

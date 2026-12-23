"use client";

import { useMemo, useState } from "react";
import { BarChart3 } from "lucide-react";
import { usePlatformStore } from "@/lib/demo/platform-store";
import { computePlatformAnalytics } from "@/lib/domain/analytics";
import { PLATFORM_TIMEZONE } from "@/lib/domain/booking-schedule";

export default function AdminAnalyticsPage() {
  const { state } = usePlatformStore();
  const [startDate, setStartDate] = useState("2026-12-01");
  const [endDate, setEndDate] = useState("2026-12-31");

  const result = useMemo(
    () =>
      computePlatformAnalytics({
        range: { startDate, endDate },
        bookings: state.bookings,
        foodLogs: state.foodLogs,
        exerciseLogs: state.exerciseLogs,
        trainers: state.trainers,
        payments: state.payments,
      }),
    [
      startDate,
      endDate,
      state.bookings,
      state.foodLogs,
      state.exerciseLogs,
      state.trainers,
      state.payments,
    ],
  );

  const maxGmv = useMemo(
    () => Math.max(1, ...result.dailySeries.map((d) => d.gmvTwd)),
    [result.dailySeries],
  );

  const kpis = [
    {
      label: "預約總數",
      value: `${result.totalBookings} 筆`,
      definition: "依課程開始時間（排除已取消與遭拒絕）",
    },
    {
      label: "完成課程數",
      value: `${result.completedSessions} 堂`,
      definition: "依課程開始時間（僅計已完成課程）",
    },
    {
      label: "活躍學員數",
      value: `${result.activeStudents} 位`,
      definition: "期間內至少 1 筆有效預約或飲食／運動打卡",
    },
    {
      label: "公開合格教練數",
      value: `${result.approvedPublicTrainers} 位`,
      definition: "期間結束日仍公開且資格審核通過（去重）",
    },
    {
      label: "總交易額（GMV）",
      value: `NT$ ${result.grossTransactionTwd.toLocaleString()}`,
      definition: `依付款成功時間且截至查詢未退款（幣別：${result.currency}）`,
    },
    {
      label: "平台抽成金額",
      value: `NT$ ${result.platformCommissionTwd.toLocaleString()}`,
      definition: `依各筆付款成立時抽成比例快照加總（幣別：${result.currency}）`,
    },
  ];

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-semibold text-brand">US-08 · 管理後台</p>
          <h1 className="mt-1 text-2xl font-bold text-ink">
            課程交易與數據統計儀表板
          </h1>
          <p className="mt-1 text-sm text-muted">
            日期區間統一以 {PLATFORM_TIMEZONE} 時區解讀 · 結算幣別：
            {result.currency}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium shadow-sm">
          <span className="text-muted">統計期間：</span>
          <input
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            className="rounded border border-slate-200 px-2 py-1"
          />
          <span>至</span>
          <input
            type="date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            className="rounded border border-slate-200 px-2 py-1"
          />
        </div>
      </header>

      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {kpis.map((kpi) => (
          <div
            key={kpi.label}
            className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
          >
            <p className="text-xs font-semibold text-muted">{kpi.label}</p>
            <p className="mt-2 text-2xl font-bold text-ink">{kpi.value}</p>
            <p className="mt-2 text-[11px] leading-4 text-muted">
              {kpi.definition}
            </p>
          </div>
        ))}
      </section>

      <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <BarChart3 className="h-5 w-5 text-brand" />
            <h2 className="text-base font-bold text-ink">
              期間每日交易額與預約趨勢
            </h2>
          </div>
          <span className="text-xs text-muted">
            期間：{result.startDate} ~ {result.endDate} · 幣別：{result.currency}
          </span>
        </div>

        {result.dailySeries.length === 0 ? (
          <p className="rounded-xl bg-slate-50 p-6 text-center text-sm text-muted">
            所選期間內無符合條件的預約或交易資料（所有指標為 0）。
          </p>
        ) : (
          <div className="space-y-3">
            {result.dailySeries.map((row) => {
              const widthPct = Math.round((row.gmvTwd / maxGmv) * 100);
              return (
                <div
                  key={row.date}
                  className="grid grid-cols-12 items-center gap-3 text-xs"
                >
                  <span className="col-span-3 font-medium text-ink sm:col-span-2">
                    {row.date}
                  </span>
                  <div className="col-span-5 sm:col-span-6">
                    <div className="h-4 w-full overflow-hidden rounded-full bg-slate-100">
                      <div
                        className="h-full rounded-full bg-brand transition-all"
                        style={{ width: `${Math.max(widthPct, 4)}%` }}
                      />
                    </div>
                  </div>
                  <span className="col-span-4 text-right font-semibold text-slate-700">
                    NT$ {row.gmvTwd.toLocaleString()}（抽成 NT${" "}
                    {row.commissionTwd.toLocaleString()} · {row.bookings} 筆）
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}

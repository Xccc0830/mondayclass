"use client";

import Link from "next/link";
import { ArrowRight, BarChart3, ShieldCheck } from "lucide-react";
import { usePlatformStore } from "@/lib/demo/platform-store";
import { computePlatformAnalytics } from "@/lib/domain/analytics";

export default function AdminPortalHome() {
  const { state, currentUserEmail } = usePlatformStore();

  const pendingQualCount = state.trainers.filter(
    (t) =>
      t.qualificationStatus === "pending" ||
      t.qualificationStatus === "needs_resubmission",
  ).length;

  const analytics = computePlatformAnalytics({
    range: { startDate: "2026-12-01", endDate: "2026-12-31" },
    bookings: state.bookings,
    foodLogs: state.foodLogs,
    exerciseLogs: state.exerciseLogs,
    trainers: state.trainers,
    payments: state.payments,
  });

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <p className="text-sm font-semibold text-brand">
          系統管理後台（Admin Portal）
        </p>
        <h1 className="mt-1 text-2xl font-bold text-ink">
          平台營運與資格審核中心
          {currentUserEmail ? `（${currentUserEmail}）` : ""}
        </h1>
        <p className="mt-2 text-sm text-muted">
          僅授權系統管理者可存取，包含教練資格審核（US-07）與課程交易數據儀表板（US-08）。
        </p>
      </section>

      <div className="grid gap-4 sm:grid-cols-2">
        <Link
          href="/admin/qualifications"
          className="group flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition hover:border-brand/50 hover:shadow-md"
        >
          <div>
            <div className="flex items-center justify-between">
              <span className="rounded-lg bg-teal-50 p-2.5">
                <ShieldCheck className="h-5 w-5 text-brand" />
              </span>
              <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
                US-07
              </span>
            </div>
            <h2 className="mt-4 text-lg font-bold text-ink group-hover:text-brand">
              教練專業資格審核
            </h2>
            <p className="mt-1.5 text-sm leading-6 text-muted">
              檢視教練證照文件與歷次審核紀錄，執行通過審核、要求補件或拒絕申請。
            </p>
          </div>
          <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs font-semibold">
            <span className="text-amber-700">
              {pendingQualCount} 件待審核／補件中
            </span>
            <span className="inline-flex items-center gap-1 text-brand">
              前往審核 <ArrowRight className="h-3.5 w-3.5" />
            </span>
          </div>
        </Link>

        <Link
          href="/admin/analytics"
          className="group flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition hover:border-brand/50 hover:shadow-md"
        >
          <div>
            <div className="flex items-center justify-between">
              <span className="rounded-lg bg-teal-50 p-2.5">
                <BarChart3 className="h-5 w-5 text-brand" />
              </span>
              <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
                US-08
              </span>
            </div>
            <h2 className="mt-4 text-lg font-bold text-ink group-hover:text-brand">
              課程交易與數據統計儀表板
            </h2>
            <p className="mt-1.5 text-sm leading-6 text-muted">
              依 Asia/Taipei 日期區間檢視預約總數、完成課程數、活躍學員、總交易額與平台抽成。
            </p>
          </div>
          <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs font-semibold">
            <span className="text-slate-700">
              本月總交易額 NT$ {analytics.grossTransactionTwd.toLocaleString()}
            </span>
            <span className="inline-flex items-center gap-1 text-brand">
              檢視報表 <ArrowRight className="h-3.5 w-3.5" />
            </span>
          </div>
        </Link>
      </div>
    </div>
  );
}

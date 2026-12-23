"use client";

import { useState } from "react";
import { CheckCircle2, FileText, ShieldAlert, XCircle } from "lucide-react";
import { usePlatformStore } from "@/lib/demo/platform-store";
import { QUALIFICATION_STATUS_LABEL } from "@/lib/domain/qualification";
import type { QualificationStatus } from "@/types/platform";

export default function AdminQualificationsPage() {
  const { state, reviewTrainerQualification } = usePlatformStore();
  const [comments, setComments] = useState<Record<string, string>>({});
  const [banner, setBanner] = useState<{ ok: boolean; text: string } | null>(
    null,
  );

  const handleReview = (trainerId: string, status: QualificationStatus) => {
    const res = reviewTrainerQualification({
      trainerId,
      status,
      comment: comments[trainerId] ?? "",
    });
    setBanner({ ok: res.ok, text: res.message });
    if (res.ok) {
      setComments((prev) => ({ ...prev, [trainerId]: "" }));
    }
  };

  return (
    <div className="space-y-6">
      <header>
        <p className="text-sm font-semibold text-brand">US-07 · 管理後台</p>
        <h1 className="mt-1 text-2xl font-bold text-ink">教練專業資格審核</h1>
        <p className="mt-1 text-sm text-muted">
          僅授權系統管理者可檢視私有 Bucket 證照文件並變更審核狀態；通過後教練才會出現在學員搜尋結果。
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

      <div className="space-y-4">
        {state.trainers.map((trainer) => (
          <section
            key={trainer.id}
            className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-lg font-bold text-ink">{trainer.name}</h2>
                  <span className="rounded-full bg-slate-100 px-3 py-0.5 text-xs font-semibold text-slate-800">
                    {QUALIFICATION_STATUS_LABEL[trainer.qualificationStatus]}
                  </span>
                </div>
                <p className="mt-1 text-xs text-muted">
                  專長：{trainer.specialties.join("、")} · 課程收費：NT${" "}
                  {trainer.sessionFeeTwd.toLocaleString()} /{" "}
                  {trainer.sessionDurationMinutes} 分鐘
                </p>
              </div>
              <span className="text-xs font-medium text-slate-600">
                學員搜尋公開狀態：
                {trainer.isPublic && trainer.qualificationStatus === "approved"
                  ? "已公開"
                  : "未公開"}
              </span>
            </div>

            <div className="grid gap-4 lg:grid-cols-2">
              <div className="rounded-xl bg-slate-50 p-4">
                <p className="mb-2 text-xs font-semibold text-slate-700">
                  證照與資歷文件（私有儲存區）
                </p>
                <ul className="space-y-1.5 text-xs">
                  {trainer.documents.map((doc) => (
                    <li
                      key={doc.id}
                      className="flex items-center justify-between rounded bg-white px-3 py-2"
                    >
                      <span className="flex items-center gap-1.5 font-medium text-ink">
                        <FileText className="h-3.5 w-3.5 text-brand" />
                        {doc.title}
                      </span>
                      <span className="text-muted">
                        {doc.fileName}（{Math.round(doc.fileSizeBytes / 1024)}{" "}
                        KB）
                      </span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="rounded-xl bg-slate-50 p-4">
                <p className="mb-2 text-xs font-semibold text-slate-700">
                  歷次審核紀錄（{trainer.reviewHistory.length}）
                </p>
                {trainer.reviewHistory.length === 0 ? (
                  <p className="text-xs text-muted">尚無審核紀錄。</p>
                ) : (
                  <ul className="space-y-1.5 text-xs">
                    {trainer.reviewHistory.map((rev) => (
                      <li key={rev.id} className="rounded bg-white px-3 py-2">
                        <span className="font-semibold text-ink">
                          [{QUALIFICATION_STATUS_LABEL[rev.status]}]{" "}
                        </span>
                        <span className="text-slate-700">{rev.comment}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
              <input
                type="text"
                value={comments[trainer.id] ?? ""}
                onChange={(e) =>
                  setComments((prev) => ({
                    ...prev,
                    [trainer.id]: e.target.value,
                  }))
                }
                placeholder="填寫審核意見（要求補件或拒絕申請時必填）"
                className="flex-1 rounded-lg border border-slate-200 px-3 py-2 text-xs"
              />
              <button
                type="button"
                onClick={() => handleReview(trainer.id, "approved")}
                className="inline-flex items-center gap-1 rounded-lg bg-brand px-3 py-2 text-xs font-semibold text-white hover:opacity-95"
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                通過審核
              </button>
              <button
                type="button"
                onClick={() => handleReview(trainer.id, "needs_resubmission")}
                className="inline-flex items-center gap-1 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-900 hover:bg-amber-100"
              >
                <ShieldAlert className="h-3.5 w-3.5" />
                要求補件
              </button>
              <button
                type="button"
                onClick={() => handleReview(trainer.id, "rejected")}
                className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-700 hover:bg-red-100"
              >
                <XCircle className="h-3.5 w-3.5" />
                未通過
              </button>
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}

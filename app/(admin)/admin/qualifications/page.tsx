"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  Eye,
  FileText,
  ShieldAlert,
  X,
  XCircle,
} from "lucide-react";
import { usePlatformStore } from "@/lib/demo/platform-store";
import { QUALIFICATION_STATUS_LABEL } from "@/lib/domain/qualification";
import type { QualificationDocument, QualificationStatus } from "@/types/platform";

export default function AdminQualificationsPage() {
  const { state, reviewTrainerQualification } = usePlatformStore();
  const [comments, setComments] = useState<Record<string, string>>({});
  const [previewDoc, setPreviewDoc] = useState<QualificationDocument | null>(
    null,
  );
  const [banner, setBanner] = useState<{ ok: boolean; text: string } | null>(
    null,
  );

  const pendingOrReviewTrainers = useMemo(
    () => state.trainers.filter((t) => t.qualificationStatus !== "approved"),
    [state.trainers],
  );

  const approvedCount = useMemo(
    () =>
      state.trainers.filter((t) => t.qualificationStatus === "approved").length,
    [state.trainers],
  );

  const handleReview = (trainerId: string, status: QualificationStatus) => {
    const res = reviewTrainerQualification({
      trainerId,
      status,
      comment: comments[trainerId] ?? "",
    });
    setBanner({
      ok: res.ok,
      text:
        res.ok && status === "approved"
          ? "已通過審核！該教練已移至「教練資料管理」區並開放學員搜尋。"
          : res.message,
    });
    if (res.ok) {
      setComments((prev) => ({ ...prev, [trainerId]: "" }));
    }
  };

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-semibold text-brand">US-07 · 管理後台</p>
          <h1 className="mt-1 text-2xl font-bold text-ink">
            待審核教練資格申請
          </h1>
          <p className="mt-1 text-sm text-muted">
            可檢視教練新上傳或補交的證照文件，並評估「通過審核」、「要求補件」或「未通過」。
          </p>
        </div>

        <Link
          href="/admin/trainers"
          className="inline-flex items-center gap-1.5 rounded-xl border border-brand bg-teal-50/50 px-4 py-2 text-xs font-semibold text-brand hover:bg-teal-50"
        >
          查看已通過教練資料（{approvedCount} 位）
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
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

      {/* 文件預覽 Modal */}
      {previewDoc ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="max-h-[85vh] w-full max-w-2xl overflow-auto rounded-2xl bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h2 className="text-base font-bold text-ink">
                  {previewDoc.title}
                </h2>
                <p className="text-xs text-muted">
                  {previewDoc.fileName} · 上傳時間：
                  {previewDoc.uploadedAt.slice(0, 16).replace("T", " ")}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewDoc(null)}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="mt-4">
              {previewDoc.previewUrl?.startsWith("data:image/") ? (
                <img
                  src={previewDoc.previewUrl}
                  alt={previewDoc.title}
                  className="mx-auto max-h-[60vh] rounded-xl object-contain"
                />
              ) : previewDoc.previewUrl?.startsWith("data:application/pdf") ? (
                <iframe
                  src={previewDoc.previewUrl}
                  title={previewDoc.title}
                  className="h-[60vh] w-full rounded-xl border border-slate-200"
                />
              ) : (
                <p className="rounded-xl bg-slate-50 p-6 text-center text-xs text-muted">
                  此為系統預設範例文件（{previewDoc.fileName}），教練實際上傳檔案後可在此直接預覽圖片或 PDF。
                </p>
              )}
            </div>
          </div>
        </div>
      ) : null}

      <div className="space-y-4">
        {pendingOrReviewTrainers.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-muted">
            目前沒有待審核或需補件的教練申請。
          </div>
        ) : (
          pendingOrReviewTrainers.map((trainer) => (
            <section
              key={trainer.id}
              className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="text-lg font-bold text-ink">
                      {trainer.name}
                    </h2>
                    <span className="rounded-full bg-amber-50 px-3 py-0.5 text-xs font-semibold text-amber-900">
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
                  學員搜尋公開狀態：未公開
                </span>
              </div>

              <div className="grid gap-4 lg:grid-cols-2">
                <div className="rounded-xl bg-slate-50 p-4">
                  <p className="mb-2 text-xs font-semibold text-slate-700">
                    證照與補交文件（共 {trainer.documents.length} 份，最新在最上方）
                  </p>
                  <ul className="space-y-2 text-xs">
                    {trainer.documents.map((doc, idx) => (
                      <li
                        key={doc.id}
                        className="flex flex-wrap items-center justify-between gap-2 rounded bg-white px-3 py-2"
                      >
                        <div>
                          <span className="flex items-center gap-1.5 font-medium text-ink">
                            <FileText className="h-3.5 w-3.5 text-brand" />
                            {doc.title}
                            {idx === 0 ? (
                              <span className="rounded bg-teal-50 px-1.5 py-0.5 text-[10px] font-semibold text-brand">
                                最新提交
                              </span>
                            ) : null}
                          </span>
                          <span className="mt-0.5 block text-[11px] text-muted">
                            {doc.fileName}（{Math.max(1, Math.round(doc.fileSizeBytes / 1024))} KB）·{" "}
                            {doc.uploadedAt.slice(0, 10)}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => setPreviewDoc(doc)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                        >
                          <Eye className="h-3.5 w-3.5 text-brand" />
                          檢視文件
                        </button>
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
          ))
        )}
      </div>
    </div>
  );
}

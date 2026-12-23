"use client";

import { useState, type FormEvent } from "react";
import { FileCheck2, UploadCloud } from "lucide-react";
import { usePlatformStore } from "@/lib/demo/platform-store";
import { QUALIFICATION_STATUS_LABEL } from "@/lib/domain/qualification";

export default function TrainerQualificationPage() {
  const { state, resubmitQualificationDoc } = usePlatformStore();
  const [selectedTrainerId, setSelectedTrainerId] = useState("t3");
  const [docTitle, setDocTitle] = useState("ACE-CPT 最新續證清晰掃描檔");
  const [fileName, setFileName] = useState("ace-cpt-renewed-2026.pdf");
  const [banner, setBanner] = useState<{ ok: boolean; text: string } | null>(
    null,
  );

  const trainer =
    state.trainers.find((t) => t.id === selectedTrainerId) ?? state.trainers[0];

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!trainer) return;
    const res = resubmitQualificationDoc({
      trainerId: trainer.id,
      title: docTitle,
      fileName,
      fileSizeBytes: 850_000,
    });
    setBanner({ ok: res.ok, text: res.message });
  };

  if (!trainer) return null;

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-semibold text-brand">US-07 · 教練專區</p>
          <h1 className="mt-1 text-2xl font-bold text-ink">
            專業資格審核狀態與補件上傳
          </h1>
          <p className="mt-1 text-sm text-muted">
            需補件時可重新提交證照文件，系統會保留先前所有審核意見與歷次結果。
          </p>
        </div>

        <label className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-medium shadow-sm">
          <span className="text-muted">檢視教練帳號：</span>
          <select
            value={selectedTrainerId}
            onChange={(e) => setSelectedTrainerId(e.target.value)}
            className="bg-transparent font-semibold text-ink focus:outline-none"
          >
            {state.trainers.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}（{QUALIFICATION_STATUS_LABEL[t.qualificationStatus]}）
              </option>
            ))}
          </select>
        </label>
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
        <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-ink">目前資格狀態</h2>
            <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-ink">
              {QUALIFICATION_STATUS_LABEL[trainer.qualificationStatus]}
            </span>
          </div>

          <p className="text-xs text-muted">
            公開搜尋與接案狀態：
            {trainer.isPublic && trainer.qualificationStatus === "approved"
              ? "已公開，學員可搜尋並預約"
              : "未公開（僅審核通過後才可公開）"}
          </p>

          <div>
            <h3 className="mb-2 text-xs font-semibold text-slate-700">
              已提交文件（私有 Bucket 受控存取）
            </h3>
            <ul className="space-y-2 text-xs">
              {trainer.documents.map((doc) => (
                <li
                  key={doc.id}
                  className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2"
                >
                  <span className="flex items-center gap-2 font-medium text-ink">
                    <FileCheck2 className="h-4 w-4 text-brand" />
                    {doc.title}
                  </span>
                  <span className="text-muted">{doc.fileName}</span>
                </li>
              ))}
            </ul>
          </div>

          {trainer.qualificationStatus === "needs_resubmission" ? (
            <form
              onSubmit={handleSubmit}
              className="space-y-3 rounded-xl border border-amber-200 bg-amber-50/50 p-4"
            >
              <div className="flex items-center gap-2 text-xs font-bold text-amber-900">
                <UploadCloud className="h-4 w-4" />
                重新提交補件文件
              </div>
              <label className="block text-xs font-medium text-slate-700">
                文件標題
                <input
                  type="text"
                  value={docTitle}
                  onChange={(e) => setDocTitle(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs"
                />
              </label>
              <label className="block text-xs font-medium text-slate-700">
                檔案名稱
                <input
                  type="text"
                  value={fileName}
                  onChange={(e) => setFileName(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs"
                />
              </label>
              <button
                type="submit"
                className="w-full rounded-lg bg-brand px-4 py-2 text-xs font-semibold text-white"
              >
                送出補件供管理者審核
              </button>
            </form>
          ) : null}
        </section>

        <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="text-base font-bold text-ink">歷次審核紀錄</h2>
          {trainer.reviewHistory.length === 0 ? (
            <p className="text-sm text-muted">尚無審核紀錄，待管理者審閱。</p>
          ) : (
            trainer.reviewHistory.map((rev) => (
              <div
                key={rev.id}
                className="rounded-xl border border-slate-100 bg-slate-50/70 p-4 text-xs"
              >
                <div className="flex items-center justify-between">
                  <span className="font-bold text-ink">
                    結果：{QUALIFICATION_STATUS_LABEL[rev.status]}
                  </span>
                  <span className="text-muted">
                    {rev.reviewedBy} · {rev.reviewedAt.slice(0, 10)}
                  </span>
                </div>
                <p className="mt-1.5 text-slate-700">{rev.comment}</p>
              </div>
            ))
          )}
        </section>
      </div>
    </div>
  );
}

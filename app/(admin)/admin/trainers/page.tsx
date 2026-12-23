"use client";

import { useMemo, useState } from "react";
import { FileText, ShieldCheck, Trash2, Users } from "lucide-react";
import { usePlatformStore } from "@/lib/demo/platform-store";
import { QUALIFICATION_STATUS_LABEL } from "@/lib/domain/qualification";

export default function AdminTrainersPage() {
  const { state, deleteTrainer } = usePlatformStore();
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [banner, setBanner] = useState<{ ok: boolean; text: string } | null>(
    null,
  );

  const approvedTrainers = useMemo(
    () =>
      state.trainers.filter((t) => t.qualificationStatus === "approved"),
    [state.trainers],
  );

  const handleDelete = (trainerId: string, trainerName: string) => {
    const res = deleteTrainer(trainerId);
    setConfirmDeleteId(null);
    setBanner({
      ok: res.ok,
      text: res.ok ? `已刪除教練「${trainerName}」的資料。` : res.message,
    });
  };

  return (
    <div className="space-y-6">
      <header>
        <p className="text-sm font-semibold text-brand">US-07 · 管理後台</p>
        <h1 className="mt-1 text-2xl font-bold text-ink">
          已通過教練資料管理（{approvedTrainers.length} 位）
        </h1>
        <p className="mt-1 text-sm text-muted">
          統一管理所有已通過資格審核並公開接案的教練資料，可檢視證照或刪除教練。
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

      {approvedTrainers.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-muted">
          目前尚無已通過審核的教練資料。
        </div>
      ) : (
        <div className="space-y-4">
          {approvedTrainers.map((trainer) => (
            <section
              key={trainer.id}
              className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <Users className="h-5 w-5 text-brand" />
                    <h2 className="text-lg font-bold text-ink">
                      {trainer.name}
                    </h2>
                    <span className="inline-flex items-center gap-1 rounded-full bg-teal-50 px-2.5 py-0.5 text-xs font-semibold text-brand">
                      <ShieldCheck className="h-3.5 w-3.5" />
                      {QUALIFICATION_STATUS_LABEL[trainer.qualificationStatus]}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-muted">
                    專長：{trainer.specialties.join("、")} · 課程收費：NT${" "}
                    {trainer.sessionFeeTwd.toLocaleString()} /{" "}
                    {trainer.sessionDurationMinutes} 分鐘
                  </p>
                  <p className="mt-2 text-xs text-slate-700">{trainer.bio}</p>
                </div>

                <div>
                  {confirmDeleteId === trainer.id ? (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleDelete(trainer.id, trainer.name)}
                        className="rounded-lg bg-red-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-700"
                      >
                        確認刪除
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700"
                      >
                        取消
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(trainer.id)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      刪除教練
                    </button>
                  )}
                </div>
              </div>

              <div className="grid gap-4 lg:grid-cols-2">
                <div className="rounded-xl bg-slate-50 p-4">
                  <p className="mb-2 text-xs font-semibold text-slate-700">
                    已核驗專業證照（{trainer.documents.length}）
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
                        <span className="text-muted">{doc.fileName}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="rounded-xl bg-slate-50 p-4">
                  <p className="mb-2 text-xs font-semibold text-slate-700">
                    歷次審核紀錄（{trainer.reviewHistory.length}）
                  </p>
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
                </div>
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}

"use client";

import { useMemo, useState, type ChangeEvent, type FormEvent } from "react";
import { FileCheck2, UploadCloud } from "lucide-react";
import { usePlatformStore } from "@/lib/demo/platform-store";
import { QUALIFICATION_STATUS_LABEL } from "@/lib/domain/qualification";

export default function TrainerQualificationPage() {
  const {
    state,
    currentUserEmail,
    currentDisplayName,
    resubmitQualificationDoc,
  } = usePlatformStore();

  const myTrainerId = useMemo(
    () =>
      currentUserEmail
        ? `trainer-${currentUserEmail.toLowerCase()}`
        : state.currentTrainerId,
    [currentUserEmail, state.currentTrainerId],
  );

  const myTrainer = useMemo(
    () => state.trainers.find((t) => t.id === myTrainerId) ?? null,
    [state.trainers, myTrainerId],
  );

  const [docTitle, setDocTitle] = useState("");
  const [selectedFile, setSelectedFile] = useState<{
    name: string;
    sizeBytes: number;
    previewUrl?: string;
  } | null>(null);
  const [banner, setBanner] = useState<{ ok: boolean; text: string } | null>(
    null,
  );

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) {
      setSelectedFile(null);
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === "string" ? reader.result : undefined;
      setSelectedFile({
        name: file.name,
        sizeBytes: file.size,
        previewUrl: result,
      });
      if (!docTitle.trim()) {
        setDocTitle(file.name.replace(/\.[^.]+$/, ""));
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!selectedFile) {
      setBanner({ ok: false, text: "請先選擇要上傳的證照或證明檔案。" });
      return;
    }
    const res = resubmitQualificationDoc({
      trainerId: myTrainerId,
      trainerName: currentDisplayName || currentUserEmail || "教練",
      title: docTitle || selectedFile.name,
      fileName: selectedFile.name,
      fileSizeBytes: selectedFile.sizeBytes,
      previewUrl: selectedFile.previewUrl,
    });
    setBanner({ ok: res.ok, text: res.message });
    if (res.ok) {
      setDocTitle("");
      setSelectedFile(null);
    }
  };

  const statusLabel = myTrainer
    ? QUALIFICATION_STATUS_LABEL[myTrainer.qualificationStatus]
    : "尚未提交文件";

  return (
    <div className="space-y-6">
      <header>
        <p className="text-sm font-semibold text-brand">US-07 · 教練專區</p>
        <h1 className="mt-1 text-2xl font-bold text-ink">
          我的專業資格與證照上傳
        </h1>
        <p className="mt-1 text-sm text-muted">
          直接上傳您的證照或資歷證明文件（PDF、JPG、PNG、WebP）供系統管理者審核；需補件時可重新上傳並保留歷次審核意見。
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

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-ink">
              {currentDisplayName || "我的"}資格審核狀態
            </h2>
            <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-ink">
              {statusLabel}
            </span>
          </div>

          <p className="text-xs text-muted">
            公開搜尋與接案狀態：
            {myTrainer?.isPublic && myTrainer.qualificationStatus === "approved"
              ? "已公開，學員可搜尋並預約"
              : "未公開（僅管理者審核通過後才可公開）"}
          </p>

          <div>
            <h3 className="mb-2 text-xs font-semibold text-slate-700">
              我已上傳的文件（私有儲存區）
            </h3>
            {!myTrainer || myTrainer.documents.length === 0 ? (
              <p className="text-xs text-muted">尚未上傳任何證照文件。</p>
            ) : (
              <ul className="space-y-2 text-xs">
                {myTrainer.documents.map((doc) => (
                  <li
                    key={doc.id}
                    className="flex items-center justify-between gap-2 rounded-lg bg-slate-50 px-3 py-2"
                  >
                    <span className="flex items-center gap-2 font-medium text-ink">
                      <FileCheck2 className="h-4 w-4 shrink-0 text-brand" />
                      {doc.title}
                    </span>
                    <span className="text-muted">
                      {doc.fileName}（{Math.max(1, Math.round(doc.fileSizeBytes / 1024))} KB）
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <form
            onSubmit={handleSubmit}
            className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4"
          >
            <div className="flex items-center gap-2 text-xs font-bold text-ink">
              <UploadCloud className="h-4 w-4 text-brand" />
              {myTrainer?.qualificationStatus === "needs_resubmission"
                ? "補交證照證明文件"
                : "上傳證照與資歷證明"}
            </div>
            <label className="block text-xs font-medium text-slate-700">
              證照／文件名稱 *
              <input
                type="text"
                value={docTitle}
                onChange={(e) => setDocTitle(e.target.value)}
                placeholder="例：NSCA-CPT 私人教練證照"
                className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs"
              />
            </label>

            <label className="flex cursor-pointer flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed border-slate-300 bg-white p-4 text-center text-xs text-muted transition hover:border-brand">
              <UploadCloud className="h-5 w-5 text-brand" />
              {selectedFile ? (
                <span className="font-semibold text-ink">
                  已選擇：{selectedFile.name}（
                  {Math.max(1, Math.round(selectedFile.sizeBytes / 1024))} KB）
                </span>
              ) : (
                <span>點擊選擇檔案（支援 PDF、JPG、PNG、WebP）</span>
              )}
              <input
                type="file"
                accept=".pdf,image/jpeg,image/png,image/webp"
                onChange={handleFileChange}
                className="hidden"
              />
            </label>

            <button
              type="submit"
              className="w-full rounded-lg bg-brand px-4 py-2.5 text-xs font-semibold text-white transition hover:opacity-95"
            >
              上傳並送出審核
            </button>
          </form>
        </section>

        <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="text-base font-bold text-ink">我的歷次審核紀錄</h2>
          {!myTrainer || myTrainer.reviewHistory.length === 0 ? (
            <p className="text-sm text-muted">
              尚無審核紀錄，上傳文件後將由系統管理者進行審閱。
            </p>
          ) : (
            myTrainer.reviewHistory.map((rev) => (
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

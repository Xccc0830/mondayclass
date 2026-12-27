"use client";

import { useState, useTransition } from "react";
import { transitionVerificationApplicationAction } from "@/actions/platform/platformActions";
import {
  canAdminTransitionReviewStatus,
  reviewStatusLabels,
} from "@/lib/domain/review";
import type {
  ReviewStatus,
  VerificationApplicationRecord,
} from "@/types/platform";

interface ReviewConsoleProps {
  demoMode: boolean;
  initialApplications: VerificationApplicationRecord[];
}

export function ReviewConsole({
  demoMode,
  initialApplications,
}: ReviewConsoleProps) {
  const [applications, setApplications] =
    useState<VerificationApplicationRecord[]>(initialApplications);
  const [comments, setComments] = useState<Record<string, string>>({});
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleTransition(appId: string, nextStatus: ReviewStatus) {
    setNotice(null);
    setError(null);
    const target = applications.find((item) => item.id === appId);
    if (!target) {
      setError("找不到指定的資格審核申請。");
      return;
    }
    if (!canAdminTransitionReviewStatus(target.status, nextStatus)) {
      setError(
        `無法從「${reviewStatusLabels[target.status]}」切換至「${reviewStatusLabels[nextStatus]}」。`,
      );
      return;
    }
    const comment = comments[appId]?.trim() || null;

    if (demoMode) {
      setApplications((prev) =>
        prev.map((item) =>
          item.id === appId
            ? {
                ...item,
                status: nextStatus,
                reviewComment: comment,
                reviewedAt: new Date().toISOString(),
              }
            : item,
        ),
      );
      setNotice(
        `已將 ${target.trainerName} 的資格申請更新為「${reviewStatusLabels[nextStatus]}」。`,
      );
      return;
    }

    startTransition(async () => {
      const res = await transitionVerificationApplicationAction({
        applicationId: appId,
        nextStatus,
        comment: comment ?? undefined,
      });
      if (!res.success) {
        setError(res.message);
        return;
      }
      setApplications((prev) =>
        prev.map((item) =>
          item.id === appId
            ? {
                ...item,
                status: nextStatus,
                reviewComment: comment,
                reviewedAt: new Date().toISOString(),
              }
            : item,
        ),
      );
      setNotice(
        `已將 ${target.trainerName} 的資格申請更新為「${reviewStatusLabels[nextStatus]}」。`,
      );
    });
  }

  return (
    <div className="space-y-6">
      {demoMode ? (
        <aside
          className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950"
          role="status"
        >
          <strong>本機展示模式（US-07）</strong>：僅「已通過」審核的教練可公開搜尋與接受學員預約。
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

      <section className="space-y-4">
        {applications.length === 0 ? (
          <p className="rounded-2xl border border-slate-200 bg-white p-6 text-sm text-muted">
            目前尚無教練資格審核申請。
          </p>
        ) : (
          applications.map((app) => (
            <article
              key={app.id}
              className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="text-lg font-bold text-ink">
                    {app.trainerName}
                  </h2>
                  <p className="text-sm text-muted">
                    證照名稱：{app.licenseName}
                  </p>
                  <p className="text-xs text-muted">
                    私有證照路徑：<code>{app.documentPath}</code>
                  </p>
                </div>
                <span className="rounded-full border border-slate-300 bg-slate-50 px-3 py-1 text-xs font-semibold text-ink">
                  狀態：{reviewStatusLabels[app.status]}
                </span>
              </div>

              {app.reviewComment ? (
                <p className="mt-3 rounded-lg bg-slate-50 p-3 text-xs text-ink">
                  前次審核意見：{app.reviewComment}
                </p>
              ) : null}

              <div className="mt-4 flex flex-wrap items-center gap-2">
                <input
                  className="form-input flex-1"
                  placeholder="填寫審核意見（選填）"
                  value={comments[app.id] ?? ""}
                  onChange={(event) =>
                    setComments((prev) => ({
                      ...prev,
                      [app.id]: event.target.value,
                    }))
                  }
                />
                <button
                  type="button"
                  disabled={isPending}
                  onClick={() => handleTransition(app.id, "needs_revision")}
                  className="rounded-lg border border-amber-400 px-3 py-2 text-xs font-semibold text-amber-900 hover:bg-amber-50 disabled:opacity-50"
                >
                  需補件
                </button>
                <button
                  type="button"
                  disabled={isPending}
                  onClick={() => handleTransition(app.id, "approved")}
                  className="rounded-lg bg-brand px-3 py-2 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-50"
                >
                  已通過
                </button>
                <button
                  type="button"
                  disabled={isPending}
                  onClick={() => handleTransition(app.id, "rejected")}
                  className="rounded-lg border border-red-300 px-3 py-2 text-xs font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50"
                >
                  未通過
                </button>
              </div>
            </article>
          ))
        )}
      </section>
    </div>
  );
}

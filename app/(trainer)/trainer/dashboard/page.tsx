"use client";

import { useMemo, useState } from "react";
import { CheckCircle2, Edit3, Heart, MessageSquare, Trash2, Users } from "lucide-react";
import { usePlatformStore } from "@/lib/demo/platform-store";
import { buildTrainerStudentOverviews } from "@/lib/domain/trainer-review";
import type { CheckinLogType } from "@/types/platform";

export default function TrainerDashboardPage() {
  const {
    state,
    markLogViewed,
    upsertTrainerFeedback,
    deleteTrainerFeedback,
    toggleTrainerLike,
  } = usePlatformStore();

  const overviews = useMemo(
    () =>
      buildTrainerStudentOverviews({
        trainerId: state.currentTrainerId,
        relationships: state.relationships,
        students: state.students,
        foodLogs: state.foodLogs,
        exerciseLogs: state.exerciseLogs,
        viewedLogs: state.viewedLogs,
      }),
    [
      state.currentTrainerId,
      state.relationships,
      state.students,
      state.foodLogs,
      state.exerciseLogs,
      state.viewedLogs,
    ],
  );

  const [selectedStudentId, setSelectedStudentId] = useState<string>(
    overviews[0]?.student.id ?? "",
  );
  const [draftComments, setDraftComments] = useState<Record<string, string>>({});
  const [editingFeedbackId, setEditingFeedbackId] = useState<string | null>(null);
  const [editingText, setEditingText] = useState("");

  const activeStudent = overviews.find((o) => o.student.id === selectedStudentId);

  const studentFoodLogs = useMemo(
    () =>
      activeStudent
        ? state.foodLogs.filter((f) => f.studentId === activeStudent.student.id)
        : [],
    [state.foodLogs, activeStudent],
  );

  const studentExerciseLogs = useMemo(
    () =>
      activeStudent
        ? state.exerciseLogs.filter(
            (e) => e.studentId === activeStudent.student.id,
          )
        : [],
    [state.exerciseLogs, activeStudent],
  );

  const handleAddFeedback = (logType: CheckinLogType, logId: string) => {
    if (!activeStudent) return;
    const key = `${logType}:${logId}`;
    const comment = draftComments[key] ?? "";
    const res = upsertTrainerFeedback({
      studentId: activeStudent.student.id,
      logType,
      logId,
      comment,
    });
    if (res.ok) {
      markLogViewed(logType, logId);
      setDraftComments((prev) => ({ ...prev, [key]: "" }));
    }
  };

  return (
    <div className="space-y-6">
      <header>
        <p className="text-sm font-semibold text-brand">US-05 · 教練專區</p>
        <h1 className="mt-1 text-2xl font-bold text-ink">
          審閱學員打卡與提供回饋
        </h1>
        <p className="mt-1 text-sm text-muted">
          僅顯示與您建立有效指導關係的學員紀錄（未授權學員不會顯示）。
        </p>
      </header>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* 學員列表 */}
        <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center gap-2">
            <Users className="h-5 w-5 text-brand" />
            <h2 className="text-base font-bold text-ink">
              指導中學員（{overviews.length}）
            </h2>
          </div>

          {overviews.map((item) => {
            const selected = item.student.id === selectedStudentId;
            return (
              <button
                key={item.student.id}
                type="button"
                onClick={() => setSelectedStudentId(item.student.id)}
                className={`w-full rounded-xl border p-4 text-left transition ${
                  selected
                    ? "border-brand bg-teal-50/60"
                    : "border-slate-100 bg-slate-50/60 hover:bg-slate-100/70"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-ink">{item.student.name}</span>
                  {item.hasUnreviewedLogs ? (
                    <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-800">
                      有未查看紀錄
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-[11px] text-teal-700">
                      <CheckCircle2 className="h-3 w-3" />
                      已全數查看
                    </span>
                  )}
                </div>
                <p className="mt-1 text-xs text-muted">{item.student.goalSummary}</p>
                <p className="mt-2 text-xs text-slate-700">
                  {item.latestLogDate
                    ? `最新紀錄：${item.latestLogDate}（${item.latestLogTypeLabel}）`
                    : "尚無紀錄"}
                </p>
              </button>
            );
          })}
        </section>

        {/* 學員打卡明細與回饋 */}
        <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-2">
          {!activeStudent ? (
            <p className="text-sm text-muted">請先從左側選擇學員。</p>
          ) : (
            <>
              <div className="border-b border-slate-100 pb-3">
                <h2 className="text-lg font-bold text-ink">
                  {activeStudent.student.name} 的每日打卡紀錄
                </h2>
                <p className="text-xs text-muted">
                  飲食紀錄 {studentFoodLogs.length} 筆 · 運動紀錄{" "}
                  {studentExerciseLogs.length} 筆
                </p>
              </div>

              {[
                ...studentFoodLogs.map((f) => ({
                  logType: "food" as const,
                  id: f.id,
                  title: `飲食｜${f.mealName}`,
                  subtitle: `${f.logDate} · ${f.calories} kcal（碳水 ${f.carbsG}g / 蛋白 ${f.proteinG}g / 脂肪 ${f.fatG}g）`,
                })),
                ...studentExerciseLogs.map((e) => ({
                  logType: "exercise" as const,
                  id: e.id,
                  title: `運動｜${e.exerciseName}`,
                  subtitle: `${e.logDate} ${e.performedAt} · ${e.durationMinutes} 分鐘`,
                })),
              ].map((entry) => {
                const key = `${entry.logType}:${entry.id}`;
                const isViewed = state.viewedLogs.some(
                  (v) =>
                    v.trainerId === state.currentTrainerId &&
                    v.logType === entry.logType &&
                    v.logId === entry.id,
                );
                const isLiked = state.likes.some(
                  (l) =>
                    l.trainerId === state.currentTrainerId &&
                    l.logType === entry.logType &&
                    l.logId === entry.id,
                );
                const feedbacks = state.feedbacks.filter(
                  (fb) => fb.logType === entry.logType && fb.logId === entry.id,
                );

                return (
                  <div
                    key={key}
                    className="space-y-3 rounded-xl border border-slate-100 bg-slate-50/70 p-4"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2">
                          <p className="font-semibold text-ink">{entry.title}</p>
                          {!isViewed ? (
                            <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800">
                              未查看
                            </span>
                          ) : null}
                        </div>
                        <p className="mt-0.5 text-xs text-muted">
                          {entry.subtitle}
                        </p>
                      </div>

                      <div className="flex items-center gap-2">
                        {!isViewed ? (
                          <button
                            type="button"
                            onClick={() => markLogViewed(entry.logType, entry.id)}
                            className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
                          >
                            標記已查看
                          </button>
                        ) : null}
                        <button
                          type="button"
                          onClick={() => {
                            markLogViewed(entry.logType, entry.id);
                            toggleTrainerLike(entry.logType, entry.id);
                          }}
                          className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-medium transition ${
                            isLiked
                              ? "border-rose-200 bg-rose-50 text-rose-700"
                              : "border-slate-200 bg-white text-slate-700 hover:bg-slate-100"
                          }`}
                        >
                          <Heart
                            className={`h-3.5 w-3.5 ${
                              isLiked ? "fill-rose-500 text-rose-500" : ""
                            }`}
                          />
                          {isLiked ? "已點讚" : "點讚"}
                        </button>
                      </div>
                    </div>

                    {feedbacks.map((fb) => (
                      <div
                        key={fb.id}
                        className="rounded-lg bg-white p-3 text-xs text-slate-700"
                      >
                        {editingFeedbackId === fb.id ? (
                          <div className="flex gap-2">
                            <input
                              type="text"
                              value={editingText}
                              onChange={(e) => setEditingText(e.target.value)}
                              className="flex-1 rounded border border-slate-200 px-2 py-1 text-xs"
                            />
                            <button
                              type="button"
                              onClick={() => {
                                upsertTrainerFeedback({
                                  studentId: activeStudent.student.id,
                                  logType: entry.logType,
                                  logId: entry.id,
                                  comment: editingText,
                                  feedbackId: fb.id,
                                });
                                setEditingFeedbackId(null);
                              }}
                              className="rounded bg-brand px-2.5 py-1 text-xs font-semibold text-white"
                            >
                              儲存
                            </button>
                          </div>
                        ) : (
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex items-start gap-2">
                              <MessageSquare className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand" />
                              <div>
                                <span className="font-semibold text-brand">
                                  {fb.trainerName}：
                                </span>
                                {fb.comment}
                              </div>
                            </div>
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingFeedbackId(fb.id);
                                  setEditingText(fb.comment);
                                }}
                                className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-ink"
                                title="編輯回饋"
                              >
                                <Edit3 className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => deleteTrainerFeedback(fb.id)}
                                className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600"
                                title="刪除回饋"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    ))}

                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={draftComments[key] ?? ""}
                        onChange={(e) =>
                          setDraftComments((prev) => ({
                            ...prev,
                            [key]: e.target.value,
                          }))
                        }
                        placeholder="輸入給學員的動作或飲食評語..."
                        className="flex-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs"
                      />
                      <button
                        type="button"
                        onClick={() => handleAddFeedback(entry.logType, entry.id)}
                        className="rounded-lg bg-brand px-3 py-1.5 text-xs font-semibold text-white hover:opacity-95"
                      >
                        送出評語
                      </button>
                    </div>
                  </div>
                );
              })}
            </>
          )}
        </section>
      </div>
    </div>
  );
}

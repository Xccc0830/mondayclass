"use client";

import Link from "next/link";
import {
  Activity,
  ArrowRight,
  ClipboardList,
  ShieldCheck,
  Users,
} from "lucide-react";
import { usePlatformStore } from "@/lib/demo/platform-store";
import { buildTrainerStudentOverviews } from "@/lib/domain/trainer-review";

export default function TrainerPortalHome() {
  const { state, currentUserEmail } = usePlatformStore();

  const overviews = buildTrainerStudentOverviews({
    trainerId: state.currentTrainerId,
    relationships: state.relationships,
    students: state.students,
    foodLogs: state.foodLogs,
    exerciseLogs: state.exerciseLogs,
    viewedLogs: state.viewedLogs,
  });

  const pendingRequests = state.bookings.filter(
    (b) =>
      b.trainerId === state.currentTrainerId &&
      b.changeRequest?.status === "pending",
  ).length;

  const cards = [
    {
      badge: "US-05",
      title: "審閱學員打卡與提供回饋",
      desc: "查看指導中學員的最新飲食與運動紀錄，新增、編輯或刪除評語並點讚。",
      href: "/trainer/dashboard",
      stat: `${overviews.length} 位指導中學員`,
      icon: <Users className="h-5 w-5 text-brand" />,
    },
    {
      badge: "US-04",
      title: "客製化課表與每日營養計畫",
      desc: "從動作庫設計課表並設定三大營養素比例（合計 100% 自動換算克數），發布給學員。",
      href: "/trainer/plans",
      stat: "課表與營養設計",
      icon: <ClipboardList className="h-5 w-5 text-brand" />,
    },
    {
      badge: "US-06",
      title: "排程管理與請假／調課處理",
      desc: "設定每週固定開放時段與例外封鎖時段，審核學員的取消或改期申請。",
      href: "/trainer/schedule",
      stat: `${pendingRequests} 筆待處理申請`,
      icon: <Activity className="h-5 w-5 text-brand" />,
    },
    {
      badge: "US-07",
      title: "專業資格與證照文件",
      desc: "查看目前審核狀態與管理者意見，需補件時可重新提交證照文件。",
      href: "/trainer/qualification",
      stat: "證照與審核紀錄",
      icon: <ShieldCheck className="h-5 w-5 text-brand" />,
    },
  ];

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <p className="text-sm font-semibold text-brand">教練專區（Trainer Portal）</p>
        <h1 className="mt-1 text-2xl font-bold text-ink">
          歡迎進入教練工作台{currentUserEmail ? `，${currentUserEmail}` : ""}
        </h1>
        <p className="mt-2 text-sm text-muted">
          這裡整合了教練端所有功能（US-04 至 US-07）：學員打卡審閱、課表與營養計畫、排程調課與資格文件。
        </p>
      </section>

      <div className="grid gap-4 sm:grid-cols-2">
        {cards.map((card) => (
          <Link
            key={card.href}
            href={card.href}
            className="group flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition hover:border-brand/50 hover:shadow-md"
          >
            <div>
              <div className="flex items-center justify-between">
                <span className="rounded-lg bg-teal-50 p-2.5">{card.icon}</span>
                <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
                  {card.badge}
                </span>
              </div>
              <h2 className="mt-4 text-lg font-bold text-ink group-hover:text-brand">
                {card.title}
              </h2>
              <p className="mt-1.5 text-sm leading-6 text-muted">{card.desc}</p>
            </div>
            <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs font-semibold">
              <span className="text-slate-600">{card.stat}</span>
              <span className="inline-flex items-center gap-1 text-brand">
                進入功能 <ArrowRight className="h-3.5 w-3.5" />
              </span>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}

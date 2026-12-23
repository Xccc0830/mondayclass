"use client";

import Link from "next/link";
import {
  ArrowRight,
  Calendar,
  CheckSquare,
  Dumbbell,
  UserCheck,
} from "lucide-react";
import { usePlatformStore } from "@/lib/demo/platform-store";

export default function StudentPortalHome() {
  const { state, currentUserEmail } = usePlatformStore();

  const myBookingsCount = state.bookings.filter(
    (b) =>
      b.studentId === state.currentStudentId &&
      b.status !== "cancelled" &&
      b.status !== "rejected",
  ).length;
  const myPublishedPlansCount = state.workoutPlans.filter(
    (p) => p.studentId === state.currentStudentId && p.status === "published",
  ).length;
  const myFoodCount = state.foodLogs.filter(
    (f) => f.studentId === state.currentStudentId,
  ).length;

  const cards = [
    {
      badge: "US-01",
      title: "健康檔案與目標設定",
      desc: "填寫身高、體重、體脂率、活動量與飲食限制，自動計算 BMR 與 TDEE。",
      href: "/profile",
      stat: "個人生理數據與目標",
      icon: <UserCheck className="h-5 w-5 text-brand" />,
    },
    {
      badge: "US-02",
      title: "每日飲食與運動打卡",
      desc: "上傳餐點照片、熱量與運動紀錄，即時追蹤每日營養目標達成率與教練評語。",
      href: "/checkins",
      stat: `已記錄 ${myFoodCount} 筆飲食`,
      icon: <CheckSquare className="h-5 w-5 text-brand" />,
    },
    {
      badge: "US-03",
      title: "線上瀏覽與預約教練",
      desc: "依專長篩選已審核公開教練、線上預約時段，並可在行事曆申請取消或改期。",
      href: "/coaches",
      stat: `${myBookingsCount} 筆有效預約`,
      icon: <Calendar className="h-5 w-5 text-brand" />,
    },
    {
      badge: "US-04",
      title: "我的訓練課表與營養計畫",
      desc: "檢視教練為您量身設計並已發布的每週訓練動作與每日營養目標。",
      href: "/plans",
      stat: `${myPublishedPlansCount} 份已發布課表`,
      icon: <Dumbbell className="h-5 w-5 text-brand" />,
    },
  ];

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <p className="text-sm font-semibold text-brand">學員專區（Student Portal）</p>
        <h1 className="mt-1 text-2xl font-bold text-ink">
          歡迎回來{currentUserEmail ? `，${currentUserEmail}` : ""}
        </h1>
        <p className="mt-2 text-sm text-muted">
          這裡整合了學員端所有功能（US-01 至 US-04）：健康檔案、每日打卡、教練預約與個人課表。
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

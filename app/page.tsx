"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { LogIn } from "lucide-react";
import { usePlatformStore } from "@/lib/demo/platform-store";

export default function HomePage() {
  const router = useRouter();
  const { currentRole, currentUserEmail } = usePlatformStore();

  useEffect(() => {
    if (currentUserEmail) {
      const target =
        currentRole === "admin"
          ? "/admin"
          : currentRole === "trainer"
            ? "/trainer"
            : "/student";
      router.replace(target);
    }
  }, [currentUserEmail, currentRole, router]);

  return (
    <div className="mx-auto max-w-lg py-10">
      <section className="rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
        <h1 className="text-2xl font-bold text-ink">
          歡迎使用 MondayClass 健身教練平台
        </h1>
        <p className="mt-2 text-sm leading-6 text-muted">
          請先登入或註冊專屬身分帳號（學員、教練或系統管理者），系統將為您開啟對應專區與完整功能。
        </p>
        <Link
          href="/login"
          className="mt-6 inline-flex items-center gap-2 rounded-xl bg-brand px-6 py-3 text-sm font-semibold text-white transition hover:opacity-95"
        >
          <LogIn className="h-4 w-4" />
          前往登入 / 註冊
        </Link>
      </section>
    </div>
  );
}

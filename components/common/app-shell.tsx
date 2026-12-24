"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createBrowserClient } from "@supabase/ssr";
import {
  Activity,
  BarChart3,
  Calendar,
  Check,
  CheckSquare,
  ClipboardList,
  Dumbbell,
  Edit3,
  Home,
  LayoutDashboard,
  LogIn,
  LogOut,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
  Users,
  X,
} from "lucide-react";
import { usePlatformStore } from "@/lib/demo/platform-store";
import type { UserRole } from "@/types/platform";

interface NavItem {
  href: string;
  label: string;
  badge: string;
  icon: ReactNode;
}

const ROLE_PORTAL_CONFIG: Record<
  UserRole,
  { title: string; roleName: string; homeHref: string; items: NavItem[] }
> = {
  student: {
    title: "學員專區",
    roleName: "學員",
    homeHref: "/student",
    items: [
      {
        href: "/student",
        label: "學員首頁",
        badge: "總覽",
        icon: <Home className="h-4 w-4" />,
      },
      {
        href: "/profile",
        label: "健康檔案",
        badge: "US-01",
        icon: <UserCheck className="h-4 w-4" />,
      },
      {
        href: "/checkins",
        label: "每日打卡",
        badge: "US-02",
        icon: <CheckSquare className="h-4 w-4" />,
      },
      {
        href: "/coaches",
        label: "預約教練",
        badge: "US-03",
        icon: <Calendar className="h-4 w-4" />,
      },
      {
        href: "/plans",
        label: "我的課表",
        badge: "US-04",
        icon: <Dumbbell className="h-4 w-4" />,
      },
    ],
  },
  trainer: {
    title: "教練專區",
    roleName: "教練",
    homeHref: "/trainer",
    items: [
      {
        href: "/trainer",
        label: "教練首頁",
        badge: "總覽",
        icon: <Home className="h-4 w-4" />,
      },
      {
        href: "/trainer/dashboard",
        label: "學員審閱",
        badge: "US-05",
        icon: <Users className="h-4 w-4" />,
      },
      {
        href: "/trainer/plans",
        label: "課表與營養",
        badge: "US-04",
        icon: <ClipboardList className="h-4 w-4" />,
      },
      {
        href: "/trainer/schedule",
        label: "排程與調課",
        badge: "US-06",
        icon: <Activity className="h-4 w-4" />,
      },
      {
        href: "/trainer/qualification",
        label: "資格文件",
        badge: "US-07",
        icon: <ShieldCheck className="h-4 w-4" />,
      },
    ],
  },
  admin: {
    title: "管理後台",
    roleName: "系統管理者",
    homeHref: "/admin",
    items: [
      {
        href: "/admin",
        label: "管理首頁",
        badge: "總覽",
        icon: <Home className="h-4 w-4" />,
      },
      {
        href: "/admin/qualifications",
        label: "資格審核",
        badge: "US-07",
        icon: <ShieldCheck className="h-4 w-4" />,
      },
      {
        href: "/admin/trainers",
        label: "教練資料管理",
        badge: "US-07",
        icon: <Users className="h-4 w-4" />,
      },
      {
        href: "/admin/analytics",
        label: "營運儀表板",
        badge: "US-08",
        icon: <BarChart3 className="h-4 w-4" />,
      },
    ],
  },
};

function getRouteRequiredRole(pathname: string): UserRole | null {
  if (pathname.startsWith("/admin")) return "admin";
  if (pathname.startsWith("/trainer")) return "trainer";
  if (
    pathname.startsWith("/student") ||
    pathname === "/profile" ||
    pathname === "/checkins" ||
    pathname === "/coaches" ||
    pathname === "/plans"
  ) {
    return "student";
  }
  return null;
}

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const {
    currentRole,
    currentUserEmail,
    currentDisplayName,
    setSessionUser,
    updateDisplayName,
  } = usePlatformStore();

  const [editingName, setEditingName] = useState(false);
  const [nameInput, setNameInput] = useState("");

  const portal = ROLE_PORTAL_CONFIG[currentRole];
  const requiredRole = getRouteRequiredRole(pathname);
  const isRoleMismatch =
    currentUserEmail !== null &&
    requiredRole !== null &&
    requiredRole !== currentRole;

  return (
    <div className="min-h-screen bg-canvas text-ink">
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <Link
            href={currentUserEmail ? portal.homeHref : "/login"}
            className="flex items-center gap-2.5"
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand text-white shadow-sm">
              <LayoutDashboard className="h-5 w-5" />
            </span>
            <div>
              <p className="text-base font-bold tracking-tight text-ink">
                MondayClass 健身教練平台
              </p>
              <p className="text-xs text-muted">
                {currentUserEmail
                  ? `${portal.title} · ${currentDisplayName}（${currentUserEmail}）`
                  : "請先登入或註冊專屬身分帳號"}
              </p>
            </div>
          </Link>

          <div className="flex flex-wrap items-center gap-2">
            {currentUserEmail ? (
              <>
                {editingName ? (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      updateDisplayName(nameInput);
                      setEditingName(false);
                    }}
                    className="flex items-center gap-1"
                  >
                    <input
                      type="text"
                      value={nameInput}
                      onChange={(e) => setNameInput(e.target.value)}
                      placeholder="輸入新名稱"
                      className="w-28 rounded-lg border border-brand px-2 py-1 text-xs focus:outline-none"
                      autoFocus
                    />
                    <button
                      type="submit"
                      className="rounded-lg bg-brand p-1.5 text-white"
                      title="儲存名稱"
                    >
                      <Check className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingName(false)}
                      className="rounded-lg bg-slate-100 p-1.5 text-slate-600"
                      title="取消"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </form>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setNameInput(currentDisplayName);
                      setEditingName(true);
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50"
                  >
                    <Edit3 className="h-3.5 w-3.5 text-brand" />
                    更改名稱
                  </button>
                )}
                <span className="rounded-lg bg-teal-50 px-3 py-1.5 text-xs font-semibold text-brand">
                  目前身分：{portal.roleName}
                </span>
                <button
                  type="button"
                  onClick={async () => {
                    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
                    const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
                    if (url && key) {
                      const supabase = createBrowserClient(url, key);
                      await supabase.auth.signOut().catch(() => null);
                    }
                    setSessionUser(null, "student");
                    router.push("/login");
                  }}
                  className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-200"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  登出切換帳號
                </button>
              </>
            ) : (
              <Link
                href="/login"
                className="inline-flex items-center gap-1 rounded-lg bg-brand px-3 py-1.5 text-xs font-semibold text-white"
              >
                <LogIn className="h-3.5 w-3.5" />
                登入 / 註冊
              </Link>
            )}
          </div>
        </div>

        {/* 僅顯示目前登入身分的專屬導覽列 */}
        {currentUserEmail && pathname !== "/login" ? (
          <nav
            aria-label={`${portal.title}導覽`}
            className="border-t border-slate-100 bg-slate-50/80"
          >
            <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-2 px-4 py-2 sm:px-6">
              <span className="mr-1 rounded bg-teal-50 px-2 py-0.5 text-[11px] font-bold text-brand">
                {portal.title}
              </span>
              {portal.items.map((item) => {
                const active = pathname === item.href;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                      active
                        ? "bg-brand text-white shadow-sm"
                        : "text-slate-700 hover:bg-white hover:text-brand"
                    }`}
                  >
                    {item.icon}
                    <span>{item.label}</span>
                    <span
                      className={`rounded px-1 py-0.5 text-[10px] ${
                        active
                          ? "bg-white/20 text-white"
                          : "bg-slate-200/70 text-slate-600"
                      }`}
                    >
                      {item.badge}
                    </span>
                  </Link>
                );
              })}
            </div>
          </nav>
        ) : null}
      </header>

      <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:py-8">
        {isRoleMismatch && requiredRole ? (
          <section className="mx-auto max-w-lg rounded-2xl border border-amber-200 bg-amber-50 p-6 text-amber-950">
            <div className="flex items-center gap-2 text-lg font-bold">
              <ShieldAlert className="h-5 w-5" />
              權限不足：無法存取{ROLE_PORTAL_CONFIG[requiredRole].title}
            </div>
            <p className="mt-2 text-sm leading-6">
              您目前登入的帳號（{currentUserEmail}）身分為「{portal.roleName}」，無法直接進入「
              {ROLE_PORTAL_CONFIG[requiredRole].title}」。若要使用該專區功能，請先登出並使用「
              {ROLE_PORTAL_CONFIG[requiredRole].roleName}」帳號登入或註冊。
            </p>
            <div className="mt-4 flex gap-2">
              <Link
                href={portal.homeHref}
                className="rounded-xl bg-brand px-4 py-2 text-xs font-semibold text-white"
              >
                返回{portal.title}
              </Link>
              <button
                type="button"
                onClick={() => {
                  setSessionUser(null, "student");
                  router.push("/login");
                }}
                className="rounded-xl border border-amber-300 bg-white px-4 py-2 text-xs font-semibold text-amber-900"
              >
                登出並切換帳號
              </button>
            </div>
          </section>
        ) : (
          children
        )}
      </div>
    </div>
  );
}

import Link from "next/link";

const navItems = [
  { href: "/profile", label: "健康檔案" },
  { href: "/checkins", label: "每日打卡" },
  { href: "/trainers", label: "教練預約" },
  { href: "/trainer", label: "教練工作台" },
  { href: "/admin/reviews", label: "資格審核" },
  { href: "/admin/analytics", label: "營運統計" },
] as const;

interface PlatformNavProps {
  currentPath?: string;
}

export function PlatformNav({ currentPath }: PlatformNavProps) {
  return (
    <nav
      aria-label="主要導覽"
      className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-sm"
    >
      <Link
        href="/profile"
        className="text-base font-bold tracking-tight text-brand"
      >
        MondayClass
      </Link>
      <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
        {navItems.map((item) => {
          const active = currentPath === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={
                active
                  ? "rounded-lg bg-brand px-3 py-1.5 text-sm font-semibold text-white"
                  : "rounded-lg px-3 py-1.5 text-sm font-medium text-ink transition hover:bg-slate-100"
              }
            >
              {item.label}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}

"use client";

import { useEffect, useState, type FormEvent } from "react";
import { createBrowserClient } from "@supabase/ssr";
import { GraduationCap, LogIn, ShieldCheck, UserCog, UserPlus, Zap } from "lucide-react";
import { usePlatformStore } from "@/lib/demo/platform-store";
import type { UserRole } from "@/types/platform";

const LOCAL_ACCOUNTS_KEY = "mondayclass:local-accounts:v1";

interface LocalAccount {
  email: string;
  password: string;
  role: UserRole;
  createdAt: string;
}

const ROLE_OPTIONS: Array<{
  role: UserRole;
  label: string;
  desc: string;
  homePath: string;
  icon: typeof GraduationCap;
}> = [
  {
    role: "student",
    label: "學員",
    desc: "健康檔案、每日打卡、預約教練、查看課表",
    homePath: "/student",
    icon: GraduationCap,
  },
  {
    role: "trainer",
    label: "教練",
    desc: "審閱打卡、課表與營養計畫、排程調課、資格文件",
    homePath: "/trainer",
    icon: UserCog,
  },
  {
    role: "admin",
    label: "系統管理者",
    desc: "教練資格審核、平台營運與交易統計儀表板",
    homePath: "/admin",
    icon: ShieldCheck,
  },
];

function getRoleLabel(role: UserRole): string {
  return ROLE_OPTIONS.find((r) => r.role === role)?.label ?? "學員";
}

function readLocalAccounts(): LocalAccount[] {
  try {
    const raw = window.localStorage.getItem(LOCAL_ACCOUNTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as LocalAccount[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveLocalAccounts(accounts: LocalAccount[]): void {
  try {
    window.localStorage.setItem(LOCAL_ACCOUNTS_KEY, JSON.stringify(accounts));
  } catch {
    // ignore
  }
}

function getBrowserSupabase() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return null;
  return createBrowserClient(url, key);
}

interface AuthPanelProps {
  initialMessage?: string;
}

export function AuthPanel({ initialMessage }: AuthPanelProps) {
  const { setSessionUser } = usePlatformStore();

  const [mode, setMode] = useState<"login" | "register">("login");
  const [selectedRole, setSelectedRole] = useState<UserRole>("student");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [statusMessage, setStatusMessage] = useState<{
    ok: boolean;
    text: string;
  } | null>(
    initialMessage ? { ok: false, text: initialMessage } : null,
  );
  const [submitting, setSubmitting] = useState(false);
  const [shortcutAccounts, setShortcutAccounts] = useState<LocalAccount[]>([]);

  useEffect(() => {
    try {
      if (!window.localStorage.getItem("mondayclass:accounts-cleared-v2")) {
        window.localStorage.removeItem(LOCAL_ACCOUNTS_KEY);
        window.localStorage.removeItem("mondayclass:current-user:v1");
        window.localStorage.removeItem("mondayclass:current-role:v1");
        window.localStorage.removeItem("mondayclass:account-names:v1");
        document.cookie = "mc_demo_session=; path=/; max-age=0; SameSite=Lax";
        window.localStorage.setItem("mondayclass:accounts-cleared-v2", "1");
        setShortcutAccounts([]);
        return;
      }
    } catch {
      // ignore
    }

    const saved = readLocalAccounts();
    if (saved.length > 0) {
      // 依「信箱 + 正規化身分」去重，保留最新一筆並清理舊的重複資料
      const dedupMap = new Map<string, LocalAccount>();
      for (const acc of saved) {
        const normalizedRole: UserRole =
          acc.role === "trainer" || acc.role === "admin" ? acc.role : "student";
        const normalizedEmail = acc.email.trim().toLowerCase();
        const key = `${normalizedEmail}::${normalizedRole}`;
        dedupMap.set(key, {
          ...acc,
          email: normalizedEmail,
          role: normalizedRole,
        });
      }
      const deduped = Array.from(dedupMap.values());
      if (
        deduped.length !== saved.length ||
        saved.some((acc) => !acc.role)
      ) {
        saveLocalAccounts(deduped);
      }
      setShortcutAccounts(deduped);
    } else {
      setShortcutAccounts([]);
    }
  }, []);

  const isValidEmail = (val: string) =>
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val.trim());

  const getRoleHome = (role: UserRole) =>
    ROLE_OPTIONS.find((r) => r.role === role)?.homePath ?? "/student";

  const completeLogin = (trimmedEmail: string, role: UserRole) => {
    document.cookie = "mc_demo_session=1; path=/; max-age=86400; SameSite=Lax";
    setSessionUser(trimmedEmail, role);
    setStatusMessage({
      ok: true,
      text: `登入成功（${getRoleLabel(role)}）！正在進入專區...`,
    });
    window.location.assign(getRoleHome(role));
  };

  const handleGoogleSignIn = async () => {
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    const supabase = getBrowserSupabase();
    if (!supabase || !supabaseUrl || !supabaseAnonKey) {
      setStatusMessage({
        ok: false,
        text: "尚未設定 Supabase 環境變數，無法啟動 Google OAuth 登入。",
      });
      return;
    }

    setSubmitting(true);
    setStatusMessage(null);
    try {
      const settingsRes = await fetch(`${supabaseUrl}/auth/v1/settings`, {
        headers: { apikey: supabaseAnonKey },
      }).catch(() => null);
      const settings = settingsRes?.ok
        ? ((await settingsRes.json()) as { external?: { google?: boolean } })
        : null;

      if (!settings?.external?.google) {
        setStatusMessage({
          ok: false,
          text: "您的 Supabase 專案尚未啟用 Google 登入（Unsupported provider）。請到 Supabase Dashboard → Authentication → Providers → Google 開啟並填入 Google OAuth Client ID 與 Client Secret。",
        });
        return;
      }

      const redirectTo = `${window.location.origin}/auth/callback?role=${selectedRole}`;
      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo,
          queryParams: {
            prompt: "select_account",
          },
        },
      });
      if (error) {
        setStatusMessage({
          ok: false,
          text: `Google OAuth 啟動失敗：${error.message}`,
        });
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const trimmedEmail = email.trim().toLowerCase();

    if (!trimmedEmail || !password) {
      setStatusMessage({ ok: false, text: "請輸入電子郵件及密碼。" });
      return;
    }

    if (!isValidEmail(trimmedEmail)) {
      setStatusMessage({
        ok: false,
        text: "請輸入有效的電子郵件格式（例如 name@gmail.com）。",
      });
      return;
    }

    setSubmitting(true);
    setStatusMessage(null);

    try {
      const accounts = readLocalAccounts();

      if (mode === "register") {
        const existingSameRole = accounts.find(
          (acc) => acc.email === trimmedEmail && acc.role === selectedRole,
        );
        if (existingSameRole) {
          setStatusMessage({
            ok: false,
            text: `此信箱已註冊過「${getRoleLabel(selectedRole)}」身分，請直接登入。`,
          });
          setMode("login");
          setSubmitting(false);
          return;
        }

        const nextAccounts: LocalAccount[] = [
          ...accounts,
          {
            email: trimmedEmail,
            password,
            role: selectedRole,
            createdAt: new Date().toISOString(),
          },
        ];
        saveLocalAccounts(nextAccounts);

        const supabase = getBrowserSupabase();
        if (supabase) {
          void supabase.auth.signUp({
            email: trimmedEmail,
            password,
            options: { data: { role: selectedRole } },
          });
        }

        completeLogin(trimmedEmail, selectedRole);
        return;
      }

      // 登入模式：依「電子郵件 + 所選身分」比對，允許同一信箱分別註冊不同身分
      const matchedAccount = accounts.find(
        (acc) => acc.email === trimmedEmail && acc.role === selectedRole,
      );
      if (matchedAccount) {
        if (matchedAccount.password !== password) {
          setStatusMessage({
            ok: false,
            text: "密碼錯誤，請確認後再試。",
          });
          return;
        }
        completeLogin(trimmedEmail, matchedAccount.role);
        return;
      }

      // 若本機尚未記錄此身分的帳號，嘗試透過 Supabase Auth 驗證
      const supabase = getBrowserSupabase();
      if (supabase) {
        const { data, error } = await supabase.auth.signInWithPassword({
          email: trimmedEmail,
          password,
        });
        if (!error && data.user) {
          saveLocalAccounts([
            ...accounts,
            {
              email: trimmedEmail,
              password,
              role: selectedRole,
              createdAt: new Date().toISOString(),
            },
          ]);
          completeLogin(trimmedEmail, selectedRole);
          return;
        }
      }

      setStatusMessage({
        ok: false,
        text: `尚未註冊「${getRoleLabel(selectedRole)}」身分的帳號，請點擊下方「還沒有帳號？點此註冊」。`,
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-lg py-6">
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <div className="flex items-center gap-2.5">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-50 text-brand">
            {mode === "login" ? (
              <LogIn className="h-5 w-5" />
            ) : (
              <UserPlus className="h-5 w-5" />
            )}
          </span>
          <div>
            <h1 className="text-xl font-bold text-ink">
              {mode === "login" ? "登入 MondayClass" : "註冊專屬身分帳號"}
            </h1>
            <p className="text-xs text-muted">
              {mode === "login"
                ? "請選擇您的帳號身分並輸入電子郵件與密碼"
                : "每個信箱僅綁定單一身分（學員／教練／管理員），不同身分需個別註冊"}
            </p>
          </div>
        </div>

        <div className="mt-6">
          <p className="mb-2 text-xs font-semibold text-slate-700">
            選擇身分 *
          </p>
          <div className="grid grid-cols-3 gap-2.5">
            {ROLE_OPTIONS.map((opt) => {
              const Icon = opt.icon;
              const active = selectedRole === opt.role;
              return (
                <button
                  key={opt.role}
                  type="button"
                  onClick={() => setSelectedRole(opt.role)}
                  className={`flex flex-col items-center rounded-xl border p-3 text-center transition ${
                    active
                      ? "border-brand bg-teal-50/70 text-brand shadow-sm"
                      : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                  }`}
                >
                  <Icon className="h-5 w-5" />
                  <span className="mt-1.5 text-sm font-bold">{opt.label}</span>
                  <span className="mt-0.5 line-clamp-2 text-[10px] leading-3 text-muted">
                    {opt.desc}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {statusMessage ? (
          <p
            className={`mt-5 rounded-xl px-4 py-3 text-sm font-medium ${
              statusMessage.ok
                ? "bg-teal-50 text-teal-900"
                : "bg-red-50 text-red-700"
            }`}
            role="status"
          >
            {statusMessage.text}
          </p>
        ) : null}

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <label className="block space-y-1.5 text-sm font-medium text-ink">
            <span>電子郵件帳號</span>
            <input
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-brand focus:outline-none"
              name="email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="example@gmail.com"
              autoComplete="email"
              required
            />
          </label>

          <label className="block space-y-1.5 text-sm font-medium text-ink">
            <span>密碼（任意字元皆可）</span>
            <input
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-brand focus:outline-none"
              name="password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="請輸入密碼"
              autoComplete={mode === "login" ? "current-password" : "new-password"}
              required
            />
          </label>

          <button
            className="w-full rounded-xl bg-brand px-5 py-3 text-sm font-semibold text-white transition hover:opacity-95 disabled:opacity-60"
            type="submit"
            disabled={submitting}
          >
            {mode === "login"
              ? `以${getRoleLabel(selectedRole)}身分登入`
              : `註冊${getRoleLabel(selectedRole)}帳號`}
          </button>

          <button
            type="button"
            disabled={submitting}
            onClick={handleGoogleSignIn}
            className="flex w-full items-center justify-center gap-2.5 rounded-xl border border-slate-200 bg-white px-5 py-3 text-sm font-semibold text-ink shadow-sm transition hover:bg-slate-50 disabled:opacity-60"
          >
            <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="#4285F4"
                d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
              />
              <path
                fill="#34A853"
                d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
              />
              <path
                fill="#FBBC05"
                d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
              />
              <path
                fill="#EA4335"
                d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
              />
            </svg>
            <span>使用 Google 帳號快速登入（{getRoleLabel(selectedRole)}）</span>
          </button>
        </form>

        <div className="mt-6 border-t border-slate-100 pt-5 text-center">
          {mode === "login" ? (
            <button
              type="button"
              onClick={() => {
                setMode("register");
                setStatusMessage(null);
              }}
              className="w-full rounded-xl border border-brand/40 bg-teal-50/40 px-4 py-2.5 text-sm font-semibold text-brand transition hover:bg-teal-50"
            >
              還沒有帳號？點此註冊
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                setMode("login");
                setStatusMessage(null);
              }}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-100"
            >
              已有帳號？返回登入
            </button>
          )}
        </div>

        {/* 快速登入三個帳號捷徑 */}
        {shortcutAccounts.length > 0 ? (
          <div className="mt-6 border-t border-slate-100 pt-5">
            <p className="mb-2.5 flex items-center gap-1.5 text-xs font-semibold text-slate-600">
              <Zap className="h-3.5 w-3.5 text-brand" />
              快速登入帳號捷徑
            </p>
            <div className="grid gap-2 sm:grid-cols-3">
              {shortcutAccounts.slice(0, 6).map((acc) => (
                <button
                  key={`${acc.email}-${acc.role}`}
                  type="button"
                  onClick={() => completeLogin(acc.email, acc.role)}
                  className="flex flex-col items-start rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-left transition hover:border-brand hover:bg-teal-50/50"
                >
                  <span className="rounded bg-white px-1.5 py-0.5 text-[10px] font-bold text-brand shadow-sm">
                    {getRoleLabel(acc.role)}
                  </span>
                  <span className="mt-1 w-full truncate text-[11px] font-medium text-ink">
                    {acc.email}
                  </span>
                </button>
              ))}
            </div>
          </div>
        ) : null}
      </section>
    </div>
  );
}

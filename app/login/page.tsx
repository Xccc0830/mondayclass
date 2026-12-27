import { signIn, signInWithGoogle, signUp } from "@/actions/auth/authActions";
import { isSupabaseConfigured } from "@/lib/supabase/server";

interface LoginPageProps {
  searchParams: Promise<{ message?: string }>;
}

const messages: Record<string, string> = {
  missing: "請輸入電子郵件及密碼。",
  "supabase-not-configured": "尚未設定 Supabase，無法完成登入或註冊。",
  "sign-in-failed": "登入失敗，請確認帳號與密碼後重試。",
  "google-sign-in-failed": "Google 登入失敗，請確認 Supabase 的 Google Auth 設定後重試。",
  "google-auth-cancelled": "已取消 Google 登入，若需登入請再試一次。",
  "auth-failed": "登入驗證失敗，請再試一次。",
  "sign-in-required": "請先登入以查看健康檔案。",
  "invalid-sign-up": "請輸入有效電子郵件及至少 8 個字元的密碼。",
  "sign-up-failed": "註冊失敗，請確認電子郵件格式後重試。",
  "site-not-configured": "尚未設定網站網址，暫時無法登入或註冊帳號。",
  "check-email": "註冊申請已送出，請依電子郵件指示完成驗證。",
  "signed-out": "已成功登出。",
};

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const { message } = await searchParams;
  const supabaseReady = isSupabaseConfigured();

  return (
    <main className="min-h-screen px-4 py-10 sm:px-6">
      <div className="mx-auto grid max-w-4xl gap-6 md:grid-cols-2">
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
          <h1 className="text-2xl font-bold text-ink">登入 MondayClass</h1>
          <p className="mt-2 text-sm text-muted">
            登入後即可建立或更新健康檔案。
          </p>
          {!supabaseReady ? (
            <p className="mt-5 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
              尚未設定 Supabase，請依 <code>.env.example</code> 設定專案環境變數。
            </p>
          ) : null}
          {message && messages[message] ? (
            <p className="mt-5 rounded-lg bg-slate-100 p-3 text-sm text-ink" role="status">
              {messages[message]}
            </p>
          ) : null}

          <form action={signInWithGoogle} className="mt-6">
            <button
              className="flex w-full items-center justify-center gap-3 rounded-lg border border-slate-300 bg-white px-5 py-3 text-sm font-semibold text-ink transition hover:bg-slate-50 disabled:opacity-60"
              type="submit"
              disabled={!supabaseReady}
            >
              <svg aria-hidden="true" className="h-5 w-5" viewBox="0 0 24 24">
                <path
                  d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                  fill="#4285F4"
                />
                <path
                  d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                  fill="#34A853"
                />
                <path
                  d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                  fill="#FBBC05"
                />
                <path
                  d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                  fill="#EA4335"
                />
              </svg>
              使用 Google 帳號登入
            </button>
          </form>

          <div className="my-6 flex items-center gap-3 text-xs text-muted">
            <span className="h-px flex-1 bg-slate-200" />
            <span>或使用電子郵件登入</span>
            <span className="h-px flex-1 bg-slate-200" />
          </div>

          <form action={signIn} className="space-y-4">
            <label className="block space-y-2 text-sm font-medium text-ink">
              電子郵件
              <input
                className="form-input"
                name="email"
                type="email"
                autoComplete="email"
                required
              />
            </label>
            <label className="block space-y-2 text-sm font-medium text-ink">
              密碼
              <input
                className="form-input"
                name="password"
                type="password"
                autoComplete="current-password"
                required
              />
            </label>
            <button
              className="w-full rounded-lg bg-brand px-5 py-3 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-60"
              type="submit"
              disabled={!supabaseReady}
            >
              登入
            </button>
          </form>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
          <h2 className="text-xl font-bold text-ink">建立帳號</h2>
          <p className="mt-2 text-sm text-muted">
            使用電子郵件及至少 8 個字元的密碼註冊。
          </p>
          <form action={signUp} className="mt-6 space-y-4">
            <label className="block space-y-2 text-sm font-medium text-ink">
              電子郵件
              <input
                className="form-input"
                name="email"
                type="email"
                autoComplete="email"
                required
              />
            </label>
            <label className="block space-y-2 text-sm font-medium text-ink">
              密碼
              <input
                className="form-input"
                name="password"
                type="password"
                autoComplete="new-password"
                minLength={8}
                required
              />
            </label>
            <button
              className="w-full rounded-lg border border-brand px-5 py-3 text-sm font-semibold text-brand hover:bg-teal-50 disabled:opacity-60"
              type="submit"
              disabled={!supabaseReady}
            >
              註冊
            </button>
          </form>
        </section>
      </div>
    </main>
  );
}

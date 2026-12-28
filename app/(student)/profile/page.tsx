import { redirect } from "next/navigation";
import { signOut } from "@/actions/auth/authActions";
import { PlatformNav } from "@/components/common/platform-nav";
import { HealthProfileForm } from "@/components/features/profile/health-profile-form";
import { findHealthProfileByUserId } from "@/lib/repositories/health-profile";
import {
  createSupabaseServerClient,
  isLocalDemoAllowed,
  isSupabaseConfigured,
} from "@/lib/supabase/server";
import { resolveStudentContext } from "@/lib/supabase/student-auth";
import type { HealthProfile } from "@/types/profile";

export const dynamic = "force-dynamic";

function ConfigurationNotice() {
  return (
    <section className="rounded-2xl border border-amber-200 bg-amber-50 p-6 text-amber-950">
      <h1 className="text-xl font-bold">尚未設定 Supabase</h1>
      <p className="mt-2 text-sm leading-6">
        請複製 <code>.env.example</code> 為 <code>.env.local</code>，填入 Supabase
        專案網址及 ANON Key，並套用資料庫遷移後重新啟動專案。
      </p>
    </section>
  );
}

interface ProfileScreenProps {
  initialProfile: HealthProfile | null;
  demoMode: boolean;
  userEmail?: string | null;
  displayName?: string | null;
  isGoogleLinked?: boolean;
}

function ProfileScreen({
  initialProfile,
  demoMode,
  userEmail,
  displayName,
  isGoogleLinked = false,
}: ProfileScreenProps) {
  return (
    <div>
      <PlatformNav currentPath="/profile" />
      {demoMode ? (
        <aside
          className="mb-6 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm leading-6 text-amber-950"
          role="status"
        >
          <strong>本機展示模式</strong>
          <p>
            資料只會暫存於目前瀏覽器分頁，關閉分頁後即清除，不會同步至
            Supabase。請勿在展示模式輸入真實敏感資料。
          </p>
        </aside>
      ) : null}
      <header className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-semibold text-brand">
            {demoMode ? "本機展示" : "學員專區"}
          </p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight text-ink">
            健康檔案與目標設定
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-muted">
            填寫身體資料以查看每日消耗熱量估算，並設定個人每日目標。
          </p>
        </div>
        {!demoMode ? (
          <div className="flex flex-wrap items-center gap-3">
            <div className="text-right">
              <div className="flex items-center justify-end gap-2">
                {displayName ? (
                  <span className="text-sm font-semibold text-ink">
                    {displayName}
                  </span>
                ) : null}
                {isGoogleLinked ? (
                  <span className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-xs font-medium text-ink">
                    Google 帳號
                  </span>
                ) : null}
              </div>
              {userEmail ? (
                <p className="text-sm text-muted">{userEmail}</p>
              ) : null}
            </div>
            <form action={signOut}>
              <button
                type="submit"
                className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-ink transition hover:bg-slate-50"
              >
                登出
              </button>
            </form>
          </div>
        ) : null}
      </header>
      <HealthProfileForm initialProfile={initialProfile} demoMode={demoMode} />
    </div>
  );
}

function DatabaseErrorNotice() {
  return (
    <section
      className="rounded-2xl border border-red-200 bg-red-50 p-6 text-red-900"
      role="alert"
    >
      <h1 className="text-xl font-bold">無法載入健康檔案</h1>
      <p className="mt-2 text-sm">
        資料庫讀取失敗，請稍後再試或檢查 Supabase 權限設定。
      </p>
    </section>
  );
}

export default async function ProfilePage() {
  if (!isSupabaseConfigured()) {
    return isLocalDemoAllowed() ? (
      <ProfileScreen initialProfile={null} demoMode />
    ) : (
      <ConfigurationNotice />
    );
  }

  const supabase = await createSupabaseServerClient();
  const authResult = await resolveStudentContext(supabase);

  if (authResult.status === "unauthenticated") {
    redirect("/login?message=sign-in-required");
  }

  if (authResult.status === "schema_unavailable") {
    return isLocalDemoAllowed() ? (
      <ProfileScreen initialProfile={null} demoMode />
    ) : (
      <DatabaseErrorNotice />
    );
  }

  if (authResult.status === "error") {
    console.error("無法驗證學員身分：", authResult.error);
    return <DatabaseErrorNotice />;
  }

  if (authResult.status === "forbidden") {
    if (authResult.role === "trainer") {
      redirect("/trainer");
    }
    if (authResult.role === "admin") {
      redirect("/admin/reviews");
    }

    return (
      <section
        className="rounded-2xl border border-amber-200 bg-amber-50 p-6 text-amber-950"
        role="alert"
      >
        <h1 className="text-xl font-bold">此頁面僅供學員使用</h1>
        <p className="mt-2 text-sm">目前帳號沒有學員權限，無法檢視健康檔案。</p>
      </section>
    );
  }

  const profileResult = await findHealthProfileByUserId(
    supabase,
    authResult.userId,
  );

  if (profileResult.status === "schema_unavailable") {
    return isLocalDemoAllowed() ? (
      <ProfileScreen initialProfile={null} demoMode />
    ) : (
      <DatabaseErrorNotice />
    );
  }

  if (profileResult.status === "error") {
    console.error("健康檔案讀取失敗：", profileResult.error);
    return <DatabaseErrorNotice />;
  }

  return (
    <ProfileScreen
      initialProfile={profileResult.profile}
      demoMode={false}
      userEmail={authResult.userEmail}
      displayName={authResult.displayName}
      isGoogleLinked={authResult.isGoogleLinked}
    />
  );
}

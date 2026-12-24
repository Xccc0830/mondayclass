import { PlatformNav } from "@/components/common/platform-nav";
import { RoleGuardNotice } from "@/components/common/role-guard-notice";
import { TrainerWorkspace } from "@/components/features/trainer/trainer-workspace";
import { demoBookings, demoFeedbacks } from "@/lib/domain/demo-platform";
import {
  fetchTrainerWorkspaceData,
  getTaipeiTodayIsoDate,
} from "@/lib/repositories/platform";
import { resolveRoleContext } from "@/lib/supabase/role-auth";
import {
  createSupabaseServerClient,
  isLocalDemoAllowed,
  isSupabaseConfigured,
} from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function TrainerPage() {
  if (!isSupabaseConfigured()) {
    const demoMode = isLocalDemoAllowed();
    return (
      <div>
        <PlatformNav currentPath="/trainer" />
        <header className="mb-8">
          <p className="text-sm font-semibold text-brand">
            教練專區 · US-04 / US-05 / US-06 / US-07
          </p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight text-ink">
            教練工作台
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-muted">
            發布客製化訓練課表與每日營養計畫、審閱學員打卡並提供評語回饋、管理開放時段與調課申請，以及查看資格審核狀態。
          </p>
        </header>
        <TrainerWorkspace
          demoMode={demoMode}
          defaultDate="2026-12-24"
          initialStudents={[]}
          initialCheckins={[]}
          initialPendingRequests={
            demoMode
              ? demoBookings.filter((item) => item.requestStatus === "pending")
              : []
          }
          initialFeedbacks={demoMode ? demoFeedbacks : []}
          initialApplications={[]}
          initialAvailabilitySlots={[]}
        />
      </div>
    );
  }

  const supabase = await createSupabaseServerClient();
  const auth = await resolveRoleContext(supabase, ["trainer"]);

  if (auth.status === "schema_unavailable" && isLocalDemoAllowed()) {
    return (
      <div>
        <PlatformNav currentPath="/trainer" />
        <header className="mb-8">
          <p className="text-sm font-semibold text-brand">
            教練專區 · US-04 / US-05 / US-06 / US-07
          </p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight text-ink">
            教練工作台
          </h1>
        </header>
        <TrainerWorkspace
          demoMode={true}
          defaultDate="2026-12-24"
          initialStudents={[]}
          initialCheckins={[]}
          initialPendingRequests={demoBookings.filter(
            (item) => item.requestStatus === "pending",
          )}
          initialFeedbacks={demoFeedbacks}
          initialApplications={[]}
          initialAvailabilitySlots={[]}
        />
      </div>
    );
  }

  if (auth.status !== "authorized") {
    return (
      <RoleGuardNotice
        currentPath="/trainer"
        sectionLabel="教練專區 · US-04 / US-05 / US-06 / US-07"
        title="教練工作台"
        status={
          auth.status === "unauthenticated"
            ? "unauthenticated"
            : auth.status === "forbidden"
              ? "forbidden"
              : "error"
        }
        currentRole={auth.status === "forbidden" ? auth.role : null}
        requiredRoleLabel="教練"
      />
    );
  }

  const data = await fetchTrainerWorkspaceData(supabase, auth.userId);
  const today = getTaipeiTodayIsoDate();

  return (
    <div>
      <PlatformNav currentPath="/trainer" />
      <header className="mb-8">
        <p className="text-sm font-semibold text-brand">
          教練專區 · US-04 / US-05 / US-06 / US-07
        </p>
        <h1 className="mt-1 text-3xl font-bold tracking-tight text-ink">
          教練工作台
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-muted">
          發布客製化訓練課表與每日營養計畫、審閱學員打卡並提供評語回饋、管理開放時段與調課申請，以及查看資格審核狀態。
        </p>
      </header>
      <TrainerWorkspace
        demoMode={false}
        defaultDate={today}
        initialStudents={data.students}
        initialCheckins={data.checkins}
        initialPendingRequests={data.bookings.filter(
          (b) => b.changeRequestType !== null,
        )}
        initialFeedbacks={data.feedbacks}
        initialApplications={data.applications}
        initialAvailabilitySlots={data.availabilitySlots}
      />
    </div>
  );
}

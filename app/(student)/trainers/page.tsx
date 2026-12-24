import { PlatformNav } from "@/components/common/platform-nav";
import { RoleGuardNotice } from "@/components/common/role-guard-notice";
import { TrainerBookingWorkspace } from "@/components/features/booking/trainer-booking-workspace";
import { demoBookings, demoTrainers } from "@/lib/domain/demo-platform";
import {
  fetchPublicTrainersWithSlots,
  fetchStudentBookings,
} from "@/lib/repositories/platform";
import { resolveRoleContext } from "@/lib/supabase/role-auth";
import {
  createSupabaseServerClient,
  isLocalDemoAllowed,
  isSupabaseConfigured,
} from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function TrainersPage() {
  if (!isSupabaseConfigured()) {
    const demoMode = isLocalDemoAllowed();
    return (
      <div>
        <PlatformNav currentPath="/trainers" />
        <header className="mb-8">
          <p className="text-sm font-semibold text-brand">學員專區 · US-03</p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight text-ink">
            線上瀏覽與預約教練課程
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-muted">
            瀏覽已通過專業資格審核且公開的教練專長、收費與空檔時間，並線上預約或提出調課申請。
          </p>
        </header>
        <TrainerBookingWorkspace
          demoMode={demoMode}
          trainers={demoMode ? demoTrainers : []}
          initialBookings={demoMode ? demoBookings : []}
        />
      </div>
    );
  }

  const supabase = await createSupabaseServerClient();
  const auth = await resolveRoleContext(supabase, ["student"]);

  if (auth.status === "schema_unavailable" && isLocalDemoAllowed()) {
    return (
      <div>
        <PlatformNav currentPath="/trainers" />
        <header className="mb-8">
          <p className="text-sm font-semibold text-brand">學員專區 · US-03</p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight text-ink">
            線上瀏覽與預約教練課程
          </h1>
        </header>
        <TrainerBookingWorkspace
          demoMode={true}
          trainers={demoTrainers}
          initialBookings={demoBookings}
        />
      </div>
    );
  }

  if (auth.status !== "authorized") {
    return (
      <RoleGuardNotice
        currentPath="/trainers"
        sectionLabel="學員專區 · US-03"
        title="線上瀏覽與預約教練課程"
        status={
          auth.status === "unauthenticated"
            ? "unauthenticated"
            : auth.status === "forbidden"
              ? "forbidden"
              : "error"
        }
        currentRole={auth.status === "forbidden" ? auth.role : null}
        requiredRoleLabel="學員"
      />
    );
  }

  const [trainers, bookings] = await Promise.all([
    fetchPublicTrainersWithSlots(supabase),
    fetchStudentBookings(supabase, auth.userId),
  ]);

  return (
    <div>
      <PlatformNav currentPath="/trainers" />
      <header className="mb-8">
        <p className="text-sm font-semibold text-brand">學員專區 · US-03</p>
        <h1 className="mt-1 text-3xl font-bold tracking-tight text-ink">
          線上瀏覽與預約教練課程
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-muted">
          瀏覽已通過專業資格審核且公開的教練專長、收費與空檔時間，並線上預約或提出調課申請。
        </p>
      </header>
      <TrainerBookingWorkspace
        demoMode={false}
        trainers={trainers}
        initialBookings={bookings}
      />
    </div>
  );
}

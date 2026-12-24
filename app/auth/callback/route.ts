import { NextResponse, type NextRequest } from "next/server";
import {
  createSupabaseServerClient,
  isSupabaseConfigured,
} from "@/lib/supabase/server";

export async function GET(request: NextRequest) {
  if (!isSupabaseConfigured()) {
    return NextResponse.redirect(
      new URL("/login?message=supabase-not-configured", request.url),
    );
  }

  const oauthError = request.nextUrl.searchParams.get("error");
  if (oauthError) {
    return NextResponse.redirect(
      new URL("/login?message=sign-in-failed", request.url),
    );
  }

  const code = request.nextUrl.searchParams.get("code");
  if (!code) {
    return NextResponse.redirect(
      new URL("/login?message=sign-up-failed", request.url),
    );
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.exchangeCodeForSession(code);
  if (error || !data.user) {
    return NextResponse.redirect(
      new URL("/login?message=sign-up-failed", request.url),
    );
  }

  const rawRole = request.nextUrl.searchParams.get("role");
  const role =
    rawRole === "trainer" || rawRole === "admin" ? rawRole : "student";
  const targetPath =
    role === "admin" ? "/admin" : role === "trainer" ? "/trainer" : "/student";

  const response = NextResponse.redirect(new URL(targetPath, request.url));
  response.cookies.set("mc_demo_session", "1", {
    path: "/",
    maxAge: 86400,
    sameSite: "lax",
  });
  response.cookies.set("mc_google_role", role, {
    path: "/",
    maxAge: 300,
    sameSite: "lax",
  });
  if (data.user.email) {
    response.cookies.set("mc_google_email", data.user.email, {
      path: "/",
      maxAge: 300,
      sameSite: "lax",
    });
  }
  const fullName =
    typeof data.user.user_metadata?.full_name === "string"
      ? data.user.user_metadata.full_name
      : typeof data.user.user_metadata?.name === "string"
        ? data.user.user_metadata.name
        : "";
  if (fullName) {
    response.cookies.set("mc_google_name", fullName, {
      path: "/",
      maxAge: 300,
      sameSite: "lax",
    });
  }

  return response;
}

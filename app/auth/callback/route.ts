import { NextResponse, type NextRequest } from "next/server";
import {
  createSupabaseServerClient,
  isSupabaseConfigured,
} from "@/lib/supabase/server";

function resolveSafeNextPath(rawNext: string | null): string {
  if (!rawNext || !rawNext.startsWith("/") || rawNext.startsWith("//")) {
    return "/profile";
  }
  return rawNext;
}

function resolveCallbackOrigin(request: NextRequest): string {
  const forwardedHost = request.headers.get("x-forwarded-host");
  if (forwardedHost && process.env.NODE_ENV !== "development") {
    const forwardedProto = request.headers.get("x-forwarded-proto") ?? "https";
    const candidate = `${forwardedProto}://${forwardedHost}`;
    if (URL.canParse(candidate)) {
      return candidate;
    }
  }
  return request.nextUrl.origin;
}

export async function GET(request: NextRequest) {
  const origin = resolveCallbackOrigin(request);

  if (!isSupabaseConfigured()) {
    return NextResponse.redirect(
      new URL("/login?message=supabase-not-configured", origin),
    );
  }

  const oauthError = request.nextUrl.searchParams.get("error");
  if (oauthError) {
    const message =
      oauthError === "access_denied" ? "google-auth-cancelled" : "auth-failed";
    return NextResponse.redirect(new URL(`/login?message=${message}`, origin));
  }

  const code = request.nextUrl.searchParams.get("code");
  if (!code) {
    return NextResponse.redirect(
      new URL("/login?message=auth-failed", origin),
    );
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.exchangeCodeForSession(code);
  if (error) {
    return NextResponse.redirect(
      new URL("/login?message=auth-failed", origin),
    );
  }

  const nextPath = resolveSafeNextPath(request.nextUrl.searchParams.get("next"));
  return NextResponse.redirect(new URL(nextPath, origin));
}

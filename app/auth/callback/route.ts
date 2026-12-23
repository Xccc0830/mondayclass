import { NextResponse, type NextRequest } from "next/server";
import {
  createSupabaseServerClient,
  isSupabaseConfigured,
} from "@/lib/supabase/server";

function readFirstHeaderValue(value: string | null): string | null {
  if (!value) {
    return null;
  }
  const first = value.split(",")[0]?.trim();
  return first ? first : null;
}

function resolveSafeNextPath(rawNext: string | null, origin: string): string {
  if (
    !rawNext ||
    !rawNext.startsWith("/") ||
    rawNext.startsWith("//") ||
    rawNext.includes("\\") ||
    /[\u0000-\u001f\u007f]/.test(rawNext)
  ) {
    return "/profile";
  }

  try {
    const resolved = new URL(rawNext, origin);
    if (resolved.origin !== origin) {
      return "/profile";
    }
    return `${resolved.pathname}${resolved.search}${resolved.hash}`;
  } catch {
    return "/profile";
  }
}

function resolveCallbackOrigin(request: NextRequest): string {
  const forwardedHost = readFirstHeaderValue(
    request.headers.get("x-forwarded-host"),
  );
  if (forwardedHost && process.env.NODE_ENV !== "development") {
    const forwardedProto =
      readFirstHeaderValue(request.headers.get("x-forwarded-proto")) ?? "https";
    const candidate = `${forwardedProto}://${forwardedHost}`;
    if (URL.canParse(candidate)) {
      return new URL(candidate).origin;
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

  const nextPath = resolveSafeNextPath(
    request.nextUrl.searchParams.get("next"),
    origin,
  );
  return NextResponse.redirect(new URL(nextPath, origin));
}

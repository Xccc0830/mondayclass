"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { validateAuthCredentials } from "@/lib/domain/auth-validation";
import {
  createSupabaseServerClient,
  isSupabaseConfigured,
} from "@/lib/supabase/server";

function readCredential(formData: FormData, key: string): string {
  const value = formData.get(key);
  if (typeof value !== "string") {
    return "";
  }
  return key === "password" ? value : value.trim();
}

function readFirstHeaderValue(value: string | null): string | null {
  if (!value) {
    return null;
  }
  const first = value.split(",")[0]?.trim();
  return first ? first : null;
}

async function resolveSiteUrl(): Promise<string | null> {
  const headerStore = await headers();
  const origin = headerStore.get("origin");
  if (origin && URL.canParse(origin)) {
    return origin;
  }

  const forwardedHost = readFirstHeaderValue(
    headerStore.get("x-forwarded-host") ?? headerStore.get("host"),
  );
  if (forwardedHost) {
    const proto =
      readFirstHeaderValue(headerStore.get("x-forwarded-proto")) ?? "http";
    const candidate = `${proto}://${forwardedHost}`;
    if (URL.canParse(candidate)) {
      return candidate;
    }
  }

  const envSiteUrl = process.env.NEXT_PUBLIC_SITE_URL;
  if (envSiteUrl && URL.canParse(envSiteUrl)) {
    return envSiteUrl;
  }

  return null;
}

export async function signIn(formData: FormData): Promise<void> {
  if (!isSupabaseConfigured()) {
    redirect("/login?message=supabase-not-configured");
  }

  const email = readCredential(formData, "email");
  const password = readCredential(formData, "password");
  const credentialError = validateAuthCredentials(email, password);
  if (credentialError) {
    redirect(
      credentialError === "missing"
        ? "/login?message=missing"
        : "/login?message=sign-in-failed",
    );
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) {
    redirect("/login?message=sign-in-failed");
  }
  redirect("/profile");
}

export async function signInWithGoogle(): Promise<void> {
  if (!isSupabaseConfigured()) {
    redirect("/login?message=supabase-not-configured");
  }

  const siteUrl = await resolveSiteUrl();
  if (!siteUrl) {
    redirect("/login?message=site-not-configured");
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: {
      redirectTo: new URL("/auth/callback", siteUrl).toString(),
      queryParams: {
        prompt: "select_account",
      },
    },
  });

  if (error || !data.url) {
    redirect("/login?message=google-sign-in-failed");
  }

  redirect(data.url);
}

export async function signUp(formData: FormData): Promise<void> {
  if (!isSupabaseConfigured()) {
    redirect("/login?message=supabase-not-configured");
  }

  const email = readCredential(formData, "email");
  const password = readCredential(formData, "password");
  const credentialError = validateAuthCredentials(email, password);
  if (credentialError) {
    redirect("/login?message=invalid-sign-up");
  }
  const siteUrl = await resolveSiteUrl();
  if (!siteUrl) {
    redirect("/login?message=site-not-configured");
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      emailRedirectTo: new URL("/auth/callback", siteUrl).toString(),
    },
  });
  if (error) {
    redirect("/login?message=sign-up-failed");
  }
  redirect("/login?message=check-email");
}

export async function signOut(): Promise<void> {
  if (!isSupabaseConfigured()) {
    redirect("/login");
  }

  const supabase = await createSupabaseServerClient();
  await supabase.auth.signOut();
  redirect("/login?message=signed-out");
}

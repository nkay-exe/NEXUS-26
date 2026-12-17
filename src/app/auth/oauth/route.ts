import { NextResponse, type NextRequest } from "next/server";
import { safeNextPath } from "@/lib/security/redirect";
import { createClient } from "@/lib/supabase/server";
import { isOAuthProvider } from "@/modules/identity/oauth";

/**
 * Starts "Continue with Google / GitHub / Apple". Supabase stores the PKCE code
 * verifier in a cookie on this response, then sends the browser to the provider.
 * It is a plain GET link (not a form) because the CSP's form-action 'self' would
 * block a form submission that redirects to another origin.
 */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const provider = searchParams.get("provider");
  if (!isOAuthProvider(provider)) return NextResponse.redirect(new URL("/login?error=oauth", request.url));

  const next = safeNextPath(searchParams.get("next"));
  // Supabase only accepts redirect URLs on its allow-list, so a spoofed Host header cannot send users elsewhere.
  const redirectTo = `${origin}/auth/callback?next=${encodeURIComponent(next)}`;

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider,
    options: { redirectTo, skipBrowserRedirect: true },
  });
  if (error || !data?.url) {
    console.error(`oauth: could not start ${provider} sign-in: ${error?.message ?? "no URL"}`);
    return NextResponse.redirect(new URL("/login?error=oauth", request.url));
  }
  return NextResponse.redirect(data.url, 303);
}

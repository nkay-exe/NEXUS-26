import { NextResponse, type NextRequest } from "next/server";
import { failureRedirect, parseConfirmLink } from "@/lib/auth/confirm-link";
import { createClient } from "@/lib/supabase/server";

/** Verifies the link from a confirmation or password-reset e-mail and starts a session. */
export async function GET(request: NextRequest) {
  const link = parseConfirmLink(request.nextUrl.searchParams);

  if (link.kind !== "invalid") {
    const supabase = await createClient();
    const { error } =
      link.kind === "token_hash"
        ? await supabase.auth.verifyOtp({ type: link.type, token_hash: link.tokenHash })
        : await supabase.auth.exchangeCodeForSession(link.code);
    if (!error) {
      if (!link.isRecovery) await supabase.rpc("log_auth_event", { p_action: "auth.sign_in" });
      return NextResponse.redirect(new URL(link.next, request.url));
    }
  }
  return NextResponse.redirect(new URL(failureRedirect(link), request.url));
}

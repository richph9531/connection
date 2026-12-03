import type { EmailOtpType } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";
import { requestOrigin } from "@/lib/request-origin";
import { createClient } from "@/lib/supabase/server";

// Email links point here with a token hash, so they work in any browser
// (unlike /auth/callback, which needs the browser that asked for the link).
export async function GET(request: NextRequest) {
  const origin = requestOrigin(request);
  const tokenHash = request.nextUrl.searchParams.get("token_hash");
  const type = request.nextUrl.searchParams.get("type") as EmailOtpType | null;
  if (tokenHash && type) {
    const supabase = await createClient();
    const { error } = await supabase.auth.verifyOtp({ type, token_hash: tokenHash });
    if (!error) return NextResponse.redirect(`${origin}/checkin`);
  }
  return NextResponse.redirect(`${origin}/login?error=link`);
}

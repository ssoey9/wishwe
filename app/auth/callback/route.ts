import { NextResponse, type NextRequest } from "next/server";
import { getAccount } from "@/lib/account";
import { createClient } from "@/lib/supabase/server";

// 카카오·구글 인증을 마치고 돌아오는 곳. 코드를 세션으로 바꾸고, 처음이면 닉네임을 받으러 보낸다.
export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get("code");
  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      const next = (await getAccount(supabase)) ? "/" : "/welcome";
      return NextResponse.redirect(new URL(next, request.url));
    }
  }
  return NextResponse.redirect(new URL("/login", request.url));
}

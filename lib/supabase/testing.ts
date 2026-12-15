// Integration 테스트용: .env.local의 Supabase 프로젝트에 실제로 가입한 클라이언트를 만든다(DEC-003).
import { randomUUID } from "node:crypto";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { createAccount } from "../account";

/** 로그인하지 않은 클라이언트. */
export function anonClient(): SupabaseClient {
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL) process.loadEnvFile(".env.local");
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    auth: { persistSession: false },
  });
}

/** 가입. Supabase 가입 한도(over_request_rate_limit)에 걸리면 한도가 풀릴 때까지 기다렸다 다시 한다. */
export async function signUpRetry(supabase: SupabaseClient, credentials: { email: string; password: string }) {
  for (let wait = 5_000; ; wait *= 2) {
    const res = await supabase.auth.signUp(credentials);
    if (res.error?.code !== "over_request_rate_limit" || wait > 40_000) return res;
    await new Promise((r) => setTimeout(r, wait));
  }
}

/** 새 테스트 계정으로 가입까지 마친 클라이언트. */
export async function accountClient(nickname: string): Promise<SupabaseClient> {
  const supabase = anonClient();
  const { error } = await signUpRetry(supabase, { email: `t-${randomUUID()}@wishwe.test`, password: randomUUID() });
  if (error) throw new Error(error.message);
  await createAccount(supabase, nickname);
  return supabase;
}

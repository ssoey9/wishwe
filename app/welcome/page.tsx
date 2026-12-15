import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getAccount } from "@/lib/account";
import { createClient } from "@/lib/supabase/server";
import { signUpWithNickname } from "../actions";
import { NicknameForm } from "../nickname-form";

export default function WelcomePage() {
  return (
    <main className="mx-auto flex w-full max-w-[430px] flex-1 flex-col gap-6 bg-page px-5 py-10 text-ink">
      <header className="flex flex-col gap-2">
        <p className="text-[11px] font-bold uppercase tracking-widest text-muted">Welcome</p>
        <h1 className="text-[26px] font-bold">깜고에게 이름을 지어 주세요</h1>
        <p className="text-sm text-muted">가입하면 깜고와 방, 옷장, 기본 모자가 생겨요.</p>
      </header>
      <Suspense>
        <SignUp />
      </Suspense>
    </main>
  );
}

async function SignUp() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data) redirect("/login");
  if (await getAccount(supabase)) redirect("/");
  return <NicknameForm action={signUpWithNickname} label="닉네임" submit="내 방 만들기" primary />;
}

import { Suspense } from "react";
import { connection } from "next/server";
import { isTestLoginEnabled } from "@/lib/test-login";
import { enterGuest, signInWithProvider } from "../actions";
import { NicknameForm } from "../nickname-form";
import { TestLoginForm } from "./test-login-form";

export default function LoginPage() {
  return (
    <main className="mx-auto flex w-full max-w-[430px] flex-1 flex-col gap-6 bg-page px-5 py-10 text-ink">
      <header className="flex flex-col gap-2">
        <p className="text-[11px] font-bold uppercase tracking-widest text-muted">Wishwe</p>
        <h1 className="text-[26px] font-bold">깜고의 방으로 들어가요</h1>
        <p className="text-sm text-muted">위시를 걸거나 친구·피드를 쓰려면 계정을 만들어요.</p>
      </header>

      <section className="flex flex-col gap-3">
        <form action={signInWithProvider.bind(null, "kakao")}>
          <button className="h-[54px] w-full rounded-full bg-ink font-bold text-surface">카카오로 시작하기</button>
        </form>
        <form action={signInWithProvider.bind(null, "google")}>
          <button className="h-[54px] w-full rounded-full border border-line bg-surface font-bold text-ink">
            구글로 시작하기
          </button>
        </form>
      </section>

      <section className="flex flex-col gap-3 rounded-[28px] bg-surface p-5">
        <h2 className="text-xl font-bold">가입 없이 둘러보기</h2>
        <NicknameForm action={enterGuest} label="닉네임만 정하면 게스트로 들어와요" submit="게스트로 들어가기" />
      </section>

      <Suspense>
        <TestLogin />
      </Suspense>
    </main>
  );
}

// 요청 시점의 환경 값으로 정한다(빌드 때 굳지 않게).
async function TestLogin() {
  await connection();
  return isTestLoginEnabled(process.env) ? <TestLoginForm /> : null;
}

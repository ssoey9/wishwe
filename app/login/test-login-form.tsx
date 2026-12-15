"use client";

import { useActionState } from "react";
import { testLogin } from "../actions";

const input = "h-11 rounded-full border border-line bg-surface px-5 text-base text-ink";

/** 개발·테스트 전용 이메일 로그인(DEC-002). 실서비스에서는 그려지지 않는다. */
export function TestLoginForm() {
  const [error, formAction, pending] = useActionState(testLogin, null);
  return (
    <form action={formAction} data-testid="test-login" className="flex flex-col gap-3 rounded-[28px] bg-surface p-5">
      <p className="text-[11px] font-bold uppercase tracking-widest text-muted">Test login</p>
      <input name="email" type="email" required aria-label="테스트 이메일" placeholder="이메일" className={input} />
      <input
        name="password"
        type="password"
        required
        minLength={6}
        aria-label="테스트 비밀번호"
        placeholder="비밀번호"
        className={input}
      />
      {error && (
        <p role="alert" className="text-sm text-accent-ink">
          {error}
        </p>
      )}
      <button disabled={pending} className="h-11 rounded-full border border-line bg-surface font-bold text-ink">
        테스트 로그인
      </button>
    </form>
  );
}

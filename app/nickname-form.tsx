"use client";

import { useActionState } from "react";
import type { FormError } from "./actions";

type Props = {
  action: (prev: FormError, formData: FormData) => Promise<FormError>;
  label: string;
  submit: string;
  primary?: boolean;
};

/** 닉네임 한 칸짜리 폼. 가입(주 버튼)과 게스트 진입(작은 버튼)에 쓴다. */
export function NicknameForm({ action, label, submit, primary = false }: Props) {
  const [error, formAction, pending] = useActionState(action, null);
  return (
    <form action={formAction} className="flex flex-col gap-3">
      <label className="flex flex-col gap-2 text-sm text-muted">
        {label}
        <input
          name="nickname"
          required
          minLength={2}
          maxLength={10}
          autoComplete="nickname"
          placeholder="한글·영문·숫자 2~10자"
          className="h-[54px] rounded-full border border-line bg-surface px-5 text-base text-ink"
        />
      </label>
      {error && (
        <p role="alert" className="text-sm text-accent-ink">
          {error}
        </p>
      )}
      {primary ? (
        // 주 행동 버튼은 화면 아래에 고정한다(DESIGN.md 2장). pb-24는 버튼에 가리지 않을 자리.
        <div className="pb-24">
          <div className="fixed inset-x-0 bottom-0 mx-auto w-full max-w-[430px] px-5 pb-5">
            <button disabled={pending} className="h-[54px] w-full rounded-full bg-ink font-bold text-surface">
              {submit}
            </button>
          </div>
        </div>
      ) : (
        <button disabled={pending} className="h-11 rounded-full border border-line bg-surface font-bold text-ink">
          {submit}
        </button>
      )}
    </form>
  );
}

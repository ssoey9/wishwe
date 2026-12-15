"use client";

import { useActionState } from "react";
import { addFriend } from "../actions";
import { smallButton } from "../_components/ui";

/** 친구 코드를 넣어 요청한다(FR-20). 초대 링크(?code=)로 들어오면 코드가 채워져 있다. */
export function FriendAdd({ code }: { code: string }) {
  const [error, formAction, pending] = useActionState(addFriend, null);
  return (
    <form action={formAction} className="flex flex-col gap-2">
      <div className="flex gap-2">
        <input
          name="code"
          aria-label="친구 코드"
          defaultValue={code}
          required
          maxLength={6}
          autoCapitalize="characters"
          placeholder="친구 코드 6자"
          className="h-11 min-w-0 flex-1 rounded-full border border-line bg-surface px-5 text-base uppercase text-ink"
        />
        <button disabled={pending} className={smallButton}>
          친구 요청
        </button>
      </div>
      {error && (
        <p role="alert" className="text-sm text-accent-ink">
          {error}
        </p>
      )}
    </form>
  );
}

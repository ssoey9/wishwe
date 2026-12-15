"use client";

import { useActionState, useState } from "react";
import { confirmGive } from "../../../actions";
import { bottomBar, primaryButton, secondaryButton, selectable } from "../../../_components/ui";

const PRESETS = [5000, 10000, 30000];
const won = (n: number) => `${n.toLocaleString("ko-KR")}원`;

/** 금액을 고르고 → 송금 링크로 이동 → 돌아와 '보냈어요'. 게스트는 닉네임을 같은 화면에서 적는다(DEC-031). */
export function GiveForm({ wishId, payLink, needNickname }: { wishId: string; payLink: string; needNickname: boolean }) {
  const [error, formAction, pending] = useActionState(confirmGive.bind(null, wishId), null);
  const [amount, setAmount] = useState("10000");
  const direct = !PRESETS.includes(Number(amount));
  return (
    <form action={formAction} className="flex flex-col gap-4">
      <input type="hidden" name="amount" value={amount} />
      <div role="group" aria-label="금액" className="grid grid-cols-3 gap-2">
        {PRESETS.map((n) => (
          <button key={n} type="button" aria-pressed={Number(amount) === n} onClick={() => setAmount(String(n))} className={`h-11 rounded-full bg-surface text-sm ${selectable(Number(amount) === n)}`}>
            {won(n)}
          </button>
        ))}
      </div>
      <label className="flex flex-col gap-2 text-sm text-muted">
        직접 입력 (1,000원 단위)
        <input
          type="number"
          inputMode="numeric"
          min={1000}
          step={1000}
          value={direct ? amount : ""}
          onChange={(e) => setAmount(e.target.value)}
          placeholder="1,000"
          className="h-[54px] rounded-full border border-line bg-surface px-5 text-base text-ink"
        />
      </label>
      {needNickname && (
        <label className="flex flex-col gap-2 text-sm text-muted">
          닉네임
          <input name="nickname" required minLength={2} maxLength={10} autoComplete="nickname" placeholder="한글·영문·숫자 2~10자" className="h-[54px] rounded-full border border-line bg-surface px-5 text-base text-ink" />
        </label>
      )}
      <a data-testid="pay-link" href={payLink} target="_blank" rel="noopener noreferrer" className={secondaryButton}>
        카카오페이 열기
      </a>
      <p className="text-sm text-muted">카카오페이에서 방금 정한 금액과 같은 금액을 입력해 주세요</p>
      <p className="text-sm text-muted">송금하고 돌아와서 아래 보냈어요를 눌러 주세요. 앱 안에서는 돈이 오가지 않아요.</p>
      {error && (
        <p role="alert" className="text-sm text-accent-ink">
          {error}
        </p>
      )}
      <div className={bottomBar}>
        <button disabled={pending} className={primaryButton}>
          보냈어요
        </button>
      </div>
    </form>
  );
}

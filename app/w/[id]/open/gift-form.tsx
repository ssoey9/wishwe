"use client";

import { useActionState, useState } from "react";
import { THANKS_MAX } from "@/lib/gift";
import { sendThanks, unwrapGift } from "../../../actions";
import { primaryButton, selectable } from "../../../_components/ui";

const field = "h-[54px] rounded-full border border-line bg-surface px-5 text-base text-ink";

/** 선물 상자 열기. 100% 미만이면 세 가지 가운데 하나를 먼저 고른다(FR-15). */
export function GiftForm({ wishId, progress, choices }: { wishId: string; progress: number; choices: readonly { id: string; name: string }[] }) {
  const [error, formAction, pending] = useActionState(unwrapGift.bind(null, wishId), null);
  const [choice, setChoice] = useState("");
  const short = progress < 100;
  return (
    <form action={formAction} className="flex flex-col gap-3">
      <input type="hidden" name="choice" value={choice} />
      {short && (
        <div role="group" aria-label="목표에 못 미쳤어요" className="flex flex-col gap-2">
          <p data-testid="gift-short" className="text-sm text-muted">
            {progress}% 모였어요. 어떻게 할까요?
          </p>
          {choices.map(({ id, name }) => (
            <button key={id} type="button" aria-pressed={choice === id} onClick={() => setChoice(id)} className={`h-11 rounded-full bg-surface text-sm ${selectable(choice === id)}`}>
              {name}
            </button>
          ))}
        </div>
      )}
      {error && (
        <p role="alert" className="text-sm text-accent-ink">
          {error}
        </p>
      )}
      <button disabled={pending || (short && !choice)} className={`${primaryButton} disabled:opacity-60`}>
        선물 상자 열기
      </button>
    </form>
  );
}

/** 고마움 인증: 사진 1장(주소) + 한마디(100자). */
export function ThanksForm({ wishId }: { wishId: string }) {
  const [error, formAction, pending] = useActionState(sendThanks.bind(null, wishId), null);
  const [note, setNote] = useState("");
  return (
    <form action={formAction} className="flex flex-col gap-3">
      <h2 className="font-bold">고마움 인증</h2>
      <label className="flex flex-col gap-2 text-sm text-muted">
        사진 주소
        <input name="imageUrl" type="url" required placeholder="https://" className={field} />
      </label>
      <label className="flex flex-col gap-2 text-sm text-muted">
        한마디
        <input name="note" required maxLength={THANKS_MAX} value={note} onChange={(e) => setNote(e.target.value)} placeholder="고마운 마음을 남겨요" className={field} />
      </label>
      {error && (
        <p role="alert" className="text-sm text-accent-ink">
          {error}
        </p>
      )}
      <button disabled={pending} className={primaryButton}>
        친구들에게 알리기
      </button>
    </form>
  );
}

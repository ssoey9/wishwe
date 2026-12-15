"use client";

import { useActionState, useState } from "react";
import { GUESTBOOK_MAX } from "@/lib/guestbook";
import { PROPS } from "@/lib/letter";
import { signGuestbook } from "../actions";
import { selectable, smallButton } from "./ui";

/** 방명록 쓰기: 스티커 1개 + 한마디 40자(FR-22). */
export function GuestbookForm({ ownerId }: { ownerId: string }) {
  const [error, formAction, pending] = useActionState(signGuestbook.bind(null, ownerId), null);
  const [sticker, setSticker] = useState<string>(PROPS[0].id);
  return (
    <form action={formAction} className="flex flex-col gap-2">
      <input type="hidden" name="sticker" value={sticker} />
      <div role="group" aria-label="스티커" className="flex flex-wrap gap-2">
        {PROPS.map(({ id, name }) => (
          <button key={id} type="button" aria-label={name} aria-pressed={sticker === id} onClick={() => setSticker(id)} className={`size-11 rounded-full bg-surface bg-contain bg-center bg-no-repeat ${selectable(sticker === id)}`} style={{ backgroundImage: `url(/assets/letter/prop_${id}.png)` }} />
        ))}
      </div>
      <div className="flex gap-2">
        <input name="body" required maxLength={GUESTBOOK_MAX} aria-label="한마디" placeholder="한마디 남기기 (40자)" className="h-11 min-w-0 flex-1 rounded-full border border-line bg-surface px-4 text-base text-ink" />
        <button disabled={pending} className={smallButton}>
          남기기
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

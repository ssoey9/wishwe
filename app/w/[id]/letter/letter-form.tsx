"use client";

import { useActionState, useState } from "react";
import { LETTER_MAX, PAPERS, PROPS, PROPS_MAX } from "@/lib/letter";
import { sendLetter } from "../../../actions";
import { bottomBar, primaryButton, selectable } from "../../../_components/ui";

const field = "h-[54px] rounded-full border border-line bg-surface px-5 text-base text-ink";

/** 편지 쓰기: 편지지 4종, 소품 최대 3개, 500자. 게스트는 닉네임을 같은 화면에서 적는다(DEC-031). */
export function LetterForm({ wishId, needNickname }: { wishId: string; needNickname: boolean }) {
  const [error, formAction, pending] = useActionState(sendLetter.bind(null, wishId), null);
  const [paper, setPaper] = useState<string>(PAPERS[0].id);
  const [props, setProps] = useState<string[]>([]);
  const [body, setBody] = useState("");
  const toggle = (id: string) => setProps((now) => (now.includes(id) ? now.filter((x) => x !== id) : now.length < PROPS_MAX ? [...now, id] : now));
  return (
    <form action={formAction} className="flex flex-col gap-4">
      <input type="hidden" name="paper" value={paper} />
      {props.map((id) => (
        <input key={id} type="hidden" name="props" value={id} />
      ))}
      <div role="group" aria-label="편지지" className="grid grid-cols-4 gap-2">
        {PAPERS.map(({ id, name }) => (
          <button key={id} type="button" aria-pressed={paper === id} onClick={() => setPaper(id)} className={`h-11 rounded-full bg-surface text-sm ${selectable(paper === id)}`}>
            {name}
          </button>
        ))}
      </div>
      <textarea
        name="body"
        required
        maxLength={LETTER_MAX}
        value={body}
        onChange={(e) => setBody(e.target.value)}
        aria-label="편지"
        placeholder="응원의 한마디를 적어 주세요"
        className="min-h-48 rounded-[28px] border border-line bg-surface p-5 text-base text-ink"
      />
      <p className="text-right text-sm text-muted">
        {body.length}/{LETTER_MAX}
      </p>
      <div role="group" aria-label="소품" className="grid grid-cols-3 gap-2">
        {PROPS.map(({ id, name }) => (
          <button key={id} type="button" aria-pressed={props.includes(id)} onClick={() => toggle(id)} className={`h-11 rounded-full bg-surface text-sm ${selectable(props.includes(id))}`}>
            {name}
          </button>
        ))}
      </div>
      <p className="text-sm text-muted">
        소품은 {PROPS_MAX}개까지 붙일 수 있어요 ({props.length}/{PROPS_MAX})
      </p>
      {needNickname && (
        <label className="flex flex-col gap-2 text-sm text-muted">
          닉네임
          <input name="nickname" required minLength={2} maxLength={10} autoComplete="nickname" placeholder="한글·영문·숫자 2~10자" className={field} />
        </label>
      )}
      {error && (
        <p role="alert" className="text-sm text-accent-ink">
          {error}
        </p>
      )}
      <div className={bottomBar}>
        <button disabled={pending} className={primaryButton}>
          편지 보내기
        </button>
      </div>
    </form>
  );
}

"use client";

import { useOptimistic, useTransition } from "react";
import { FACES, type Face } from "@/lib/look";
import { FaceAvatar } from "../_components/face-avatar";
import { card, selectable } from "../_components/ui";
import { changeFace } from "../actions";

/** 내 얼굴 카드와 표정 5종(FR-25). 누르는 즉시 얼굴이 바뀌고, 저장은 뒤에서 한다. 서버가 거절하면 되돌아간다. */
export function FacePicker({ nickname, face: saved, hatId }: { nickname: string; face: Face; hatId: number }) {
  const [face, setFace] = useOptimistic(saved);
  const [saving, startTransition] = useTransition();

  const choose = (next: Face) =>
    startTransition(async () => {
      setFace(next);
      await changeFace(next);
    });

  return (
    <>
      <section data-testid="my-face" aria-busy={saving} className={`${card} flex items-center gap-4`}>
        <FaceAvatar look={{ face, hatId }} size={88} />
        <div className="min-w-0">
          <h2 className="truncate text-xl font-bold">{nickname}</h2>
          <p className="break-keep text-sm text-muted">친구 목록과 편지에 이 얼굴이 보여요</p>
        </div>
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="font-bold">표정</h2>
        <div className="grid grid-cols-5 gap-2">
          {FACES.map(({ id, name }) => (
            <button key={id} aria-pressed={face === id} onClick={() => choose(id)} className="flex flex-col items-center gap-2 text-[13px]">
              <FaceAvatar look={{ face: id, hatId }} size={56} className={selectable(face === id)} />
              <span className={face === id ? "font-bold" : "text-muted"}>{name}</span>
            </button>
          ))}
        </div>
      </section>
    </>
  );
}

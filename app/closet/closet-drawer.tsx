"use client";

import { useActionState, useLayoutEffect, useState } from "react";
import Link from "next/link";
import { itemName } from "@/lib/gift";
import { HAT_UNLOCKS, POSES, ROOM_BGS, hatChoices, pick, type Choice, type Look } from "@/lib/look";
import { FaceAvatar } from "../_components/face-avatar";
import { CheckIcon, LockIcon } from "../_components/icons";
import { KkamgoFigure } from "../_components/kkamgo-figure";
import { Room, logo } from "../_components/room";
import { selectable, textButton } from "../_components/ui";
import { saveRoom } from "../actions";

const TABS = ["모자", "위시 아이템", "배경·조명", "포즈"] as const;
type Tab = (typeof TABS)[number];

const POSE_FRAME = { 1: "walk1", 2: "stand", 3: "sit" } as const;

const box = "relative flex aspect-square items-center justify-center overflow-hidden rounded-[18px]";
const cell = `${box} bg-panel`;
// 잠긴 칸: 점선 테두리 + 자물쇠 + 흐린 그림(DESIGN.md 5장)
const lockedCell = `${box} border-2 border-dashed border-muted/40 bg-surface text-muted`;
const hint = "break-keep text-[13px] text-muted";

function Checked() {
  return (
    <span className="absolute right-1 top-1 flex size-5 items-center justify-center rounded-full bg-ink text-surface">
      <CheckIcon className="size-3" />
    </span>
  );
}

/**
 * 꾸미기 서랍(FR-05). 고르는 즉시 위 무대에 미리보기되고, 저장을 눌러야 방이 바뀐다.
 * 고른 것(changes)만 들고 있다가 저장된 모습 위에 얹어 그린다.
 */
export function ClosetDrawer({ saved, closet, ornaments }: { saved: Look; closet: string[]; ornaments: number }) {
  const [tab, setTab] = useState<Tab>("모자");
  const [changes, setChanges] = useState<Partial<Choice>>({});
  const [error, save, saving] = useActionState(saveRoom, null);
  const look = pick(saved, changes, closet);
  const changed = look.hatId !== saved.hatId || look.bg !== saved.bg || look.pose !== saved.pose;

  // 나갔다 돌아오면 저장된 모습과 첫 탭에서 다시 시작한다(화면이 가려질 때 비운다).
  useLayoutEffect(
    () => () => {
      setChanges({});
      setTab("모자");
    },
    [],
  );

  const choose = (change: Partial<Choice>) => setChanges({ ...changes, ...change });

  return (
    <Room
      look={look}
      ornaments={ornaments}
      header={
        <Link href="/" className={logo}>
          kkamgo
        </Link>
      }
    >
      <section className="sheet relative -mt-6 flex flex-1 flex-col gap-4 rounded-t-[40px] bg-surface px-5 pb-8 pt-3 text-ink">
        <div className="mx-auto h-1 w-10 rounded-full bg-line" />
        <form action={save} className="flex items-center justify-between">
          <h1 className="text-xl font-bold">꾸미기</h1>
          <input type="hidden" name="hatId" value={look.hatId} />
          <input type="hidden" name="bg" value={look.bg} />
          <input type="hidden" name="pose" value={look.pose} />
          <div className="flex items-center gap-4">
            <button type="button" disabled={!changed} onClick={() => setChanges({})} className={`${textButton} disabled:opacity-40`}>
              되돌리기
            </button>
            <button disabled={saving} className="h-11 rounded-full bg-ink px-5 font-bold text-surface">
              저장
            </button>
          </div>
        </form>
        {error && (
          <p role="alert" className="text-sm text-accent-ink">
            {error}
          </p>
        )}

        <div role="tablist" className="grid grid-cols-4 rounded-full bg-panel p-1">
          {TABS.map((name) => (
            <button
              key={name}
              role="tab"
              aria-selected={tab === name}
              onClick={() => setTab(name)}
              className={`h-10 rounded-full text-sm ${tab === name ? "bg-surface font-bold text-ink" : "text-muted"}`}
            >
              {name}
            </button>
          ))}
        </div>

        {tab === "모자" && (
          <div role="tabpanel" aria-label="모자" className="flex flex-col gap-3">
            <div className="grid grid-cols-5 gap-2">
              {hatChoices(closet).map(({ id, locked }) => {
                const label = `모자 No.${String(id).padStart(2, "0")}`;
                return locked ? (
                  <button key={id} disabled aria-label={`${label} 잠김`} className={lockedCell}>
                    <FaceAvatar look={{ face: look.face, hatId: id }} size={56} className="opacity-30 grayscale" />
                    <LockIcon className="absolute right-1 top-1 size-4" />
                  </button>
                ) : (
                  <button
                    key={id}
                    aria-label={label}
                    aria-pressed={look.hatId === id}
                    onClick={() => choose({ hatId: id })}
                    className={`${cell} ${selectable(look.hatId === id)}`}
                  >
                    <FaceAvatar look={{ face: look.face, hatId: id }} size={56} />
                    {look.hatId === id && <Checked />}
                  </button>
                );
              })}
            </div>
            <p className={hint}>
              잠긴 모자는 참여로 열려요: {hatChoices(closet).filter((h) => h.locked).map((h) => `No.${String(h.id).padStart(2, "0")} ${HAT_UNLOCKS[h.id]}`).join(" · ") || "모두 열었어요"}
            </p>
          </div>
        )}

        {tab === "위시 아이템" && (
          <div role="tabpanel" aria-label="위시 아이템" className="flex flex-col gap-3">
            <p className={hint}>위시가 이뤄지면 그 선물이 깜고 아이템이 돼요</p>
            <div className="grid grid-cols-3 gap-2">
              {closet.filter((item) => itemName(item)).map((item, i) => (
                <div key={i} data-testid="wish-item" className={`${cell} text-sm`}>
                  {itemName(item)}
                </div>
              ))}
              {!closet.some((item) => itemName(item)) && <div className={`${lockedCell} text-sm`}>아직 없어요</div>}
            </div>
          </div>
        )}

        {tab === "배경·조명" && (
          <div role="tabpanel" aria-label="배경·조명" className="flex flex-col gap-3">
            <div className="grid grid-cols-4 gap-2">
              {ROOM_BGS.map(({ id, name }) => (
                <button key={id} aria-pressed={look.bg === id} onClick={() => choose({ bg: id })} className="flex flex-col items-center gap-1 text-sm">
                  <span data-bg={id} className={`room ${box} w-full bg-(--wall) ${selectable(look.bg === id)}`}>
                    <span className="absolute inset-x-0 bottom-0 h-[30%] bg-(--floor)" />
                    <span className="room-spot absolute bottom-[12%] left-[20%] h-[24%] w-[60%]" />
                    {look.bg === id && <Checked />}
                  </span>
                  <span className={look.bg === id ? "font-bold" : "text-muted"}>{name}</span>
                </button>
              ))}
            </div>
            <p className={hint}>배경과 조명은 한 쌍으로 바뀌어요</p>
          </div>
        )}

        {tab === "포즈" && (
          <div role="tabpanel" aria-label="포즈" className="flex flex-col gap-3">
            <div className="grid grid-cols-4 gap-2">
              {POSES.map(({ id, name }) => (
                <button key={id} aria-pressed={look.pose === id} onClick={() => choose({ pose: id })} className="flex flex-col items-center gap-1 text-sm">
                  <span className={`${cell} w-full ${selectable(look.pose === id)}`}>
                    <KkamgoFigure look={look} frame={POSE_FRAME[id]} className="mt-[22%] w-[62%]" />
                    {look.pose === id && <Checked />}
                  </span>
                  <span className={look.pose === id ? "font-bold" : "text-muted"}>{name}</span>
                </button>
              ))}
            </div>
            <p className={hint}>산책은 방 안을 스스로 돌아다니고, 서기와 앉기는 한자리에 가만히 있어요</p>
          </div>
        )}
      </section>
    </Room>
  );
}

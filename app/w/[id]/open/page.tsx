import { Suspense } from "react";
import { redirect } from "next/navigation";
import Link from "next/link";
import { getAccount } from "@/lib/account";
import { CATEGORIES, SHORTFALL_CHOICES } from "@/lib/gift";
import { getGift } from "@/lib/letters";
import { isFace } from "@/lib/look";
import { createClient } from "@/lib/supabase/server";
import { FaceAvatar } from "../../../_components/face-avatar";
import { BackIcon } from "../../../_components/icons";
import { card, column, eyebrow, pageTitle } from "../../../_components/ui";
import { GiftForm, ThanksForm } from "./gift-form";

// `/w/[id]/open` 선물 도착 (FR-15·17·18·19). 주인만 본다. 공개일 0시(KST) 전에는 상자가 닫혀 있다.
export default function OpenPage({ params }: PageProps<"/w/[id]/open">) {
  return (
    <main className={column}>
      <Suspense>
        <Open params={params} />
      </Suspense>
    </main>
  );
}

async function Open({ params }: Pick<PageProps<"/w/[id]/open">, "params">) {
  const { id } = await params;
  const supabase = await createClient();
  if (!(await getAccount(supabase))) redirect("/login");
  const gift = await getGift(supabase, id);
  const item = CATEGORIES.find((c) => c.id === gift?.category);
  return (
    <section className="flex flex-1 flex-col gap-5 bg-page px-5 pb-10 pt-6 text-ink">
      <Link href="/" aria-label="뒤로" className="-ml-1 flex size-10 items-center">
        <BackIcon className="size-6" />
      </Link>
      {!gift ? (
        <h1 data-testid="gift-missing" className={pageTitle}>
          내 위시가 아니에요
        </h1>
      ) : (
        <>
          <div className="flex flex-col gap-2">
            <p className={eyebrow}>Gift</p>
            <h1 className={pageTitle}>{gift.title}</h1>
          </div>
          {gift.status === "active" && !gift.revealed && (
            <p data-testid="gift-sealed" className={card}>
              {gift.revealAt.slice(5).replace("-", "월 ")}일 0시에 선물 상자가 열려요.
            </p>
          )}
          {gift.status === "active" && gift.revealed && (
            <>
              <p className={card}>선물 도착! 상자를 열어 볼까요?</p>
              <GiftForm wishId={id} progress={gift.progress} choices={SHORTFALL_CHOICES} />
            </>
          )}
          {gift.status !== "active" && (
            <>
              <section data-testid="gift-opened" className={`${card} flex flex-col gap-3`}>
                <h2 className="font-bold">{item?.name} 아이템이 옷장에 생겼어요</h2>
                <Link href="/closet" className="text-sm font-bold text-muted">
                  옷장에서 보기
                </Link>
                <p className="text-sm text-muted">함께한 친구들</p>
                <ul className="flex flex-wrap gap-3">
                  {gift.friends.map((f) => (
                    <li key={f.nickname} className="flex flex-col items-center gap-1 text-sm">
                      <FaceAvatar look={{ face: isFace(f.face) ? f.face : "default", hatId: 1 }} size={46} />
                      {f.nickname}
                    </li>
                  ))}
                </ul>
              </section>
              {gift.thanked ? (
                <p data-testid="thanks-done" className="text-sm text-muted">
                  고마움 인증을 보냈어요.
                </p>
              ) : (
                <ThanksForm wishId={id} />
              )}
            </>
          )}
        </>
      )}
    </section>
  );
}

import { Suspense } from "react";
import Link from "next/link";
import { getGive } from "@/lib/gives";
import { getOwnerStats, getWish } from "@/lib/wishes";
import { createClient } from "@/lib/supabase/server";
import { BackIcon } from "../../_components/icons";
import { Room } from "../../_components/room";
import { column, pageTitle, primaryButton, secondaryButton } from "../../_components/ui";
import { Reactions } from "../../_components/reactions";
import { WishCard } from "../../_components/wish-card";
import { ShareButton } from "./share-button";

// `/w/[id]` 위시 공유 링크 (FR-10). 로그인하지 않은 사람도 그 위시 카드가 걸린 방을 연다.
// 방이 '친구만'이어도 이 위시 카드까지는 본다(DEC-020). 서버(get_wish)가 방을 그리는 값만 내려 준다.
export default function WishPage({ params }: PageProps<"/w/[id]">) {
  return (
    <main className={column}>
      <Suspense>
        <WishRoom params={params} />
      </Suspense>
    </main>
  );
}

const back = (
  <Link href="/" aria-label="뒤로" className="-ml-1 flex size-10 shrink-0 items-center">
    <BackIcon className="size-6" />
  </Link>
);

async function WishRoom({ params }: Pick<PageProps<"/w/[id]">, "params">) {
  const { id } = await params;
  const supabase = await createClient();
  const found = await getWish(supabase, id);
  if (!found) {
    return (
      <section data-testid="wish-missing" className="flex flex-1 flex-col gap-6 bg-page px-5 pb-10 pt-6 text-ink">
        {back}
        <h1 className={pageTitle}>찾을 수 없는 위시예요</h1>
      </section>
    );
  }
  const give = await getGive(supabase, id, null);
  return (
    <Room
      look={found.look}
      solo
      header={
        <div className="flex items-start gap-1">
          {back}
          <div>
            <h1 className="text-xl font-bold">{found.nickname}의 위시</h1>
            <p className="text-sm opacity-80">깜고가 사는 방이에요</p>
          </div>
        </div>
      }
    >
      <div className="flex flex-col gap-3 px-5 pb-10">
        <WishCard wish={found.wish} nickname={found.nickname} stats={give?.isOwner ? await getOwnerStats(supabase, id) : null} />
        <Reactions supabase={supabase} wishId={found.wish.id} isOwner={!!give?.isOwner} />
        {!give?.isOwner && (
          <>
            <Link href={`/w/${found.wish.id}/give`} className={primaryButton}>
              보태기
            </Link>
            <Link href={`/w/${found.wish.id}/letter`} className={secondaryButton}>
              응원 편지 쓰기
            </Link>
          </>
        )}
        <ShareButton path={`/w/${found.wish.id}`} />
      </div>
    </Room>
  );
}

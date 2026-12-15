import { Suspense } from "react";
import Link from "next/link";
import { getRoom } from "@/lib/room";
import { ROOM_CLOSED_MESSAGE } from "@/lib/room-access";
import { createClient } from "@/lib/supabase/server";
import { getOwnerStats, getRoomWish } from "@/lib/wishes";
import { BackIcon } from "../../_components/icons";
import { Room } from "../../_components/room";
import { column, pageTitle } from "../../_components/ui";
import { Guestbook } from "../../_components/guestbook";
import { Reactions } from "../../_components/reactions";
import { WishCard } from "../../_components/wish-card";

// `/room/[userId]` 친구 방 (FR-06). 볼 수 있는 방인지는 서버(DB 함수 get_room)가 정하고,
// 볼 수 없으면 방의 값이 아예 내려오지 않는다. 방명록(FR-22)과 리액션(FR-23)이 위시 카드 아래에 붙는다.
export default function RoomPage({ params }: PageProps<"/room/[userId]">) {
  return (
    <main className={column}>
      <Suspense>
        <FriendRoom params={params} />
      </Suspense>
    </main>
  );
}

const back = (
  <Link href="/" aria-label="뒤로" className="-ml-1 flex size-10 shrink-0 items-center">
    <BackIcon className="size-6" />
  </Link>
);

async function FriendRoom({ params }: Pick<PageProps<"/room/[userId]">, "params">) {
  const { userId } = await params;
  const supabase = await createClient();
  const [room, wish, { data: auth }] = await Promise.all([getRoom(supabase, userId), getRoomWish(supabase, userId), supabase.auth.getClaims()]);

  if (!room) {
    return (
      <section data-testid="room-closed" className="flex flex-1 flex-col gap-6 bg-page px-5 pb-10 pt-6 text-ink">
        {back}
        <div className="flex flex-col gap-2">
          <h1 className={pageTitle}>{ROOM_CLOSED_MESSAGE}</h1>
          <p className="text-sm text-muted">이 방은 주인의 친구에게만 열려 있어요.</p>
        </div>
      </section>
    );
  }

  return (
    <Room
      look={room.look}
      solo
      header={
        <div className="flex items-start gap-1">
          {back}
          <div>
            <h1 className="text-xl font-bold">{room.nickname}의 방</h1>
            <p className="text-sm opacity-80">{auth?.claims.sub === userId ? "친구에게는 내 방이 이렇게 보여요" : "깜고가 사는 방이에요"}</p>
          </div>
        </div>
      }
    >
      <div className="flex flex-col gap-3 px-5 pb-10">
        {wish && (
          <>
            <WishCard wish={wish} nickname={room.nickname} stats={auth?.claims.sub === userId ? await getOwnerStats(supabase, wish.id) : null} />
            <Reactions supabase={supabase} wishId={wish.id} isOwner={auth?.claims.sub === userId} />
          </>
        )}
        <Guestbook supabase={supabase} ownerId={userId} isOwner={auth?.claims.sub === userId} />
      </div>
    </Room>
  );
}

import { Suspense } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getAccount, type Account } from "@/lib/account";
import { GUEST_COOKIE, parseGuest, type Guest } from "@/lib/guest";
import { toLook } from "@/lib/look";
import { getOrnaments } from "@/lib/season";
import { VISIBILITIES } from "@/lib/room-access";
import { createClient } from "@/lib/supabase/server";
import { getOwnerStats, getRoomWish, type WishCard as Wish } from "@/lib/wishes";
import { FaceAvatar } from "./_components/face-avatar";
import { HatIcon } from "./_components/icons";
import { Guestbook } from "./_components/guestbook";
import { Reactions } from "./_components/reactions";
import { WishCard } from "./_components/wish-card";
import { Room, logo } from "./_components/room";
import { bottomBar, column, eyebrow, pageTitle, primaryButton, roomCard, secondaryButton, selectable, smallButton, textButton } from "./_components/ui";
import { changeVisibility, signOut } from "./actions";

// `/` 내 방 = 프로필 (FR-03). 가입한 사람에게는 깜고가 사는 방이고, 방이 없는 사람(게스트·로그인 전)에게는 안내다.
export default function HomePage() {
  return (
    <main className={column}>
      <Suspense>
        <Home />
      </Suspense>
    </main>
  );
}

async function Home() {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  if (!claims) return <NoRoom guest={parseGuest((await cookies()).get(GUEST_COOKIE)?.value)} />;
  const account = await getAccount(supabase);
  if (!account) redirect("/welcome");
  const wish = await getRoomWish(supabase, account.id);
  return <MyRoom supabase={supabase} account={account} wish={wish} stats={wish && (await getOwnerStats(supabase, wish.id))} ornaments={await getOrnaments(supabase, account.id)} />;
}

function MyRoom({ supabase, account, wish, stats, ornaments }: { supabase: SupabaseClient; account: Account; wish: Wish | null; stats: { total: number; participants: number } | null; ornaments: number }) {
  const look = toLook(account);
  return (
    <Room look={look} ornaments={ornaments} header={<p className={logo}>kkamgo</p>}>
      <div className="flex flex-col gap-3 px-5 pb-10">
        <section data-testid="profile" className={`${roomCard} flex items-center gap-3`}>
          <FaceAvatar look={look} size={46} />
          <div className="min-w-0 flex-1">
            <h1 data-testid="nickname" className="truncate font-bold">
              {account.nickname}
            </h1>
            <p className="text-sm text-muted">
              친구 코드 <span data-testid="friend-code">{account.friendCode}</span>
            </p>
          </div>
          <Link href="/friends" className={smallButton}>
            표정 바꾸기
          </Link>
        </section>

        {wish ? (
          <>
            <WishCard wish={wish} nickname={account.nickname} stats={stats} />
            <Reactions supabase={supabase} wishId={wish.id} isOwner />
            <Link href={`/w/${wish.id}`} className={secondaryButton}>
              위시 공유하기
            </Link>
          </>
        ) : (
          <Link href="/wish/new" className={secondaryButton}>
            위시 등록하기
          </Link>
        )}

        <Guestbook supabase={supabase} ownerId={account.id} isOwner />

        <Link href="/mailbox" className={secondaryButton}>
          우편함
        </Link>

        <Link href="/feed" className={secondaryButton}>
          친구 소식
        </Link>

        <Link href="/friends" className={secondaryButton}>
          친구
        </Link>

        <Link href="/closet" className={secondaryButton}>
          <HatIcon />
          꾸미기
        </Link>

        <section className={`${roomCard} flex flex-col gap-3`}>
          <h2 className="text-sm text-muted">내 방을 볼 수 있는 사람</h2>
          <form action={changeVisibility} className="grid grid-cols-2 gap-2">
            {VISIBILITIES.map(({ id, name }) => (
              <button
                key={id}
                name="visibility"
                value={id}
                aria-pressed={account.visibility === id}
                className={`h-11 rounded-full bg-surface text-sm text-ink ${selectable(account.visibility === id)}`}
              >
                {name}
              </button>
            ))}
          </form>
          <Link href={`/room/${account.id}`} className={textButton}>
            친구가 보는 내 방 보기
          </Link>
        </section>

        {/* 바닥 위에 바로 놓이는 글자라 방의 글자색을 쓴다(밤·초록 배경에서 muted는 보이지 않는다). */}
        <form action={signOut} className="flex justify-center pt-2">
          <button className="text-sm font-bold text-(color:--room-ink)">로그아웃</button>
        </form>
      </div>
    </Room>
  );
}

// 방은 가입한 사람에게만 있다. 게스트는 공유 링크로 친구 방에 간다(FR-02).
function NoRoom({ guest }: { guest: Guest | null }) {
  return (
    <section data-testid={guest ? "guest" : "signed-out"} className="flex flex-1 flex-col gap-2 bg-page px-5 pb-28 pt-10">
      <p className={eyebrow}>Wishwe</p>
      {guest ? (
        <>
          <h1 className={pageTitle}>
            게스트 <strong data-testid="nickname">{guest.nickname}</strong>(으)로 들어왔어요
          </h1>
          <p className="text-sm text-muted">친구가 보낸 링크로 친구 방에 놀러 갈 수 있어요. 내 방은 가입하면 생겨요.</p>
        </>
      ) : (
        <>
          <h1 className={pageTitle}>깜고가 사는 방이 내 프로필이에요</h1>
          <p className="text-sm text-muted">로그인하면 깜고와 내 방이 생겨요.</p>
        </>
      )}
      <div className={bottomBar}>
        <Link href="/login" className={primaryButton}>
          {guest ? "내 방도 만들기" : "로그인"}
        </Link>
      </div>
    </section>
  );
}

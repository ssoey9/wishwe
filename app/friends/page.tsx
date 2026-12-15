import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getAccount } from "@/lib/account";
import { listFriends } from "@/lib/friends";
import { toLook } from "@/lib/look";
import { createClient } from "@/lib/supabase/server";
import { BackIcon } from "../_components/icons";
import { card, column, eyebrow, pageTitle } from "../_components/ui";
import { ShareButton } from "../w/[id]/share-button";
import { FacePicker } from "./face-picker";
import { FriendAdd } from "./friend-add";
import { FriendList } from "./friend-list";

// `/friends` 내 프로필 얼굴과 표정 고르기(FR-25), 친구 코드·초대·요청·목록(FR-20). 탭 바는 T09에서 붙는다.
// 탭 바가 생기기 전까지는 뒤로 가기로 내 방에 돌아간다.
export default function FriendsPage({ searchParams }: PageProps<"/friends">) {
  return (
    <main className={`${column} gap-6 bg-page px-5 pb-10 pt-6 text-ink`}>
      <Link href="/" aria-label="뒤로" className="-ml-1 flex size-10 items-center">
        <BackIcon className="size-6" />
      </Link>
      <header className="flex flex-col gap-2">
        <p className={eyebrow}>Profile</p>
        <h1 className={pageTitle}>내 프로필 얼굴</h1>
      </header>
      <Suspense>
        <MyFace />
        <Friends searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function MyFace() {
  const account = await getAccount(await createClient());
  if (!account) redirect("/login");
  const { face, hatId } = toLook(account);
  return <FacePicker nickname={account.nickname} face={face} hatId={hatId} />;
}

async function Friends({ searchParams }: Pick<PageProps<"/friends">, "searchParams">) {
  const supabase = await createClient();
  const account = await getAccount(supabase);
  if (!account) redirect("/login");
  const { code } = await searchParams;
  return (
    <>
      <section className={`${card} flex flex-col gap-3`}>
        <h2 className="font-bold">친구 추가</h2>
        <p className="text-sm text-muted">
          내 친구 코드 <strong data-testid="my-friend-code">{account.friendCode}</strong>
        </p>
        <ShareButton path={`/friends?code=${account.friendCode}`} />
        <FriendAdd code={typeof code === "string" ? code.slice(0, 6) : ""} />
      </section>
      <FriendList rows={await listFriends(supabase)} />
    </>
  );
}

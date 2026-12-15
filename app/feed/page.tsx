import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getAccount } from "@/lib/account";
import { createClient } from "@/lib/supabase/server";
import { BackIcon } from "../_components/icons";
import { column, eyebrow, pageTitle, secondaryButton } from "../_components/ui";
import { loadFeed } from "../actions";
import { FeedList } from "./feed-list";

// `/feed` 위시 피드 (FR-21). 서로 수락한 친구의 소식만, 최신순, 20개씩. 어디에도 금액이 없다. 탭 바는 T09에서 붙는다.
export default function FeedPage() {
  return (
    <main className={`${column} gap-6 bg-page px-5 pb-10 pt-6 text-ink`}>
      <Link href="/" aria-label="뒤로" className="-ml-1 flex size-10 items-center">
        <BackIcon className="size-6" />
      </Link>
      <header className="flex flex-col gap-2">
        <p className={eyebrow}>Feed</p>
        <h1 className={pageTitle}>친구 소식</h1>
      </header>
      <Suspense>
        <Feed />
      </Suspense>
    </main>
  );
}

async function Feed() {
  if (!(await getAccount(await createClient()))) redirect("/login");
  const { cards, next } = await loadFeed(null);
  if (cards.length === 0) {
    return (
      <div data-testid="feed-empty" className="flex flex-col gap-3">
        <p className="text-sm text-muted">아직 친구 소식이 없어요. 서로 수락한 친구의 소식이 여기에 모여요.</p>
        <Link href="/friends" className={secondaryButton}>
          친구 추가하기
        </Link>
      </div>
    );
  }
  return <FeedList first={cards} next={next} />;
}

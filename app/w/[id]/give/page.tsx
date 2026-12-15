import { Suspense } from "react";
import { cookies } from "next/headers";
import Link from "next/link";
import { getAccount } from "@/lib/account";
import { GUEST_COOKIE, parseGuest } from "@/lib/guest";
import { getGive } from "@/lib/gives";
import { createClient } from "@/lib/supabase/server";
import { BackIcon } from "../../../_components/icons";
import { suggestFriend } from "../../../actions";
import { column, eyebrow, pageTitle, secondaryButton } from "../../../_components/ui";
import { GiveForm } from "./give-form";

// `/w/[id]/give` 보태기 (FR-11~14). 금액 → 주인의 송금 링크로 이동 → 돌아와 '보냈어요'.
// 앱 안에서 돈이 오가지 않는다. 남의 금액도, 합계도 내려오지 않고 진행률(%)만 보인다(FR-13).
export default function GivePage({ params }: PageProps<"/w/[id]/give">) {
  return (
    <main className={column}>
      <Suspense>
        <Give params={params} />
      </Suspense>
    </main>
  );
}

const won = (n: number) => `${n.toLocaleString("ko-KR")}원`;

async function Give({ params }: Pick<PageProps<"/w/[id]/give">, "params">) {
  const { id } = await params;
  const supabase = await createClient();
  const guest = parseGuest((await cookies()).get(GUEST_COOKIE)?.value);
  const info = await getGive(supabase, id, guest?.token ?? null);
  const account = await getAccount(supabase);
  const body = !info ? (
    <h1 data-testid="give-missing" className={pageTitle}>
      찾을 수 없는 위시예요
    </h1>
  ) : (
    <>
      <div className="flex flex-col gap-2">
        <p className={eyebrow}>Give</p>
        <h1 className={pageTitle}>{info.title}</h1>
        <p data-testid="give-progress" className="text-sm text-muted">
          {info.progress}% 모였어요
        </p>
      </div>
      {info.mine > 0 && (
        <p data-testid="give-mine" className="rounded-[28px] bg-accent-soft p-4 text-sm">
          내가 보낸 금액 <strong>{won(info.mine)}</strong> (나만 볼 수 있어요)
        </p>
      )}
      {info.mine > 0 && account && !info.isOwner && (
        // 보태기 뒤 '친구 맺기' 제안(FR-20). 서로 수락해야 친구가 된다.
        <form action={suggestFriend.bind(null, id)}>
          <button className={secondaryButton}>친구 맺기</button>
        </form>
      )}
      {info.isOwner ? (
        <p className="text-sm text-muted">내 위시에는 보탤 수 없어요.</p>
      ) : info.progress >= 100 ? (
        <p data-testid="give-closed" className="text-sm text-muted">
          목표를 다 채워서 보태기가 닫혔어요.
        </p>
      ) : info.payLink ? (
        <GiveForm wishId={id} payLink={info.payLink} needNickname={!guest && !account} />
      ) : (
        // 송금 링크가 없는 위시는 보태기 대신 응원 편지만 쓴다(FR-12, DEC-032).
        <div className="flex flex-col gap-2">
          <Link href={`/w/${id}/letter`} className={secondaryButton}>
            응원 편지 쓰기
          </Link>
          <p className="text-sm text-muted">이 위시는 송금 링크가 없어요. 편지로 응원해 주세요.</p>
        </div>
      )}
    </>
  );
  return (
    <section className="flex flex-1 flex-col gap-5 bg-page px-5 pb-28 pt-6 text-ink">
      <Link href={`/w/${id}`} aria-label="뒤로" className="-ml-1 flex size-10 items-center">
        <BackIcon className="size-6" />
      </Link>
      {body}
    </section>
  );
}

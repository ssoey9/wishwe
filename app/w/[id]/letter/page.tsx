import { Suspense } from "react";
import { cookies } from "next/headers";
import Link from "next/link";
import { getAccount } from "@/lib/account";
import { GUEST_COOKIE, parseGuest } from "@/lib/guest";
import { getGive } from "@/lib/gives";
import { createClient } from "@/lib/supabase/server";
import { BackIcon } from "../../../_components/icons";
import { column, eyebrow, pageTitle } from "../../../_components/ui";
import { LetterForm } from "./letter-form";

// `/w/[id]/letter` 응원 편지 쓰기 (FR-16). 편지지·소품을 고르고 500자까지 쓴다. 공개일 0시(KST) 전에는 주인도 못 읽는다.
export default function LetterPage({ params }: PageProps<"/w/[id]/letter">) {
  return (
    <main className={column}>
      <Suspense>
        <Letter params={params} />
      </Suspense>
    </main>
  );
}

async function Letter({ params }: Pick<PageProps<"/w/[id]/letter">, "params">) {
  const { id } = await params;
  const supabase = await createClient();
  const info = await getGive(supabase, id, null);
  const guest = parseGuest((await cookies()).get(GUEST_COOKIE)?.value);
  return (
    <section className="flex flex-1 flex-col gap-5 bg-page px-5 pb-28 pt-6 text-ink">
      <Link href={`/w/${id}`} aria-label="뒤로" className="-ml-1 flex size-10 items-center">
        <BackIcon className="size-6" />
      </Link>
      {!info ? (
        <h1 data-testid="letter-missing" className={pageTitle}>
          편지를 쓸 수 없는 위시예요
        </h1>
      ) : info.isOwner ? (
        <p className="text-sm text-muted">내 위시에는 편지를 쓸 수 없어요.</p>
      ) : (
        <>
          <div className="flex flex-col gap-2">
            <p className={eyebrow}>Letter</p>
            <h1 className={pageTitle}>{info.title}</h1>
            <p className="text-sm text-muted">편지는 공개일이 되어야 주인이 읽을 수 있어요.</p>
          </div>
          <LetterForm wishId={id} needNickname={!guest && !(await getAccount(supabase))} />
        </>
      )}
    </section>
  );
}

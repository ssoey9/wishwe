import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getAccount } from "@/lib/account";
import { createClient } from "@/lib/supabase/server";
import { addDays, kstDate, REVEAL_MAX_DAYS } from "@/lib/wish";
import { BackIcon } from "../../_components/icons";
import { column, eyebrow, pageTitle } from "../../_components/ui";
import { WishForm } from "./wish-form";

// `/wish/new` 위시 등록 (FR-07~09, 12).
export default function NewWishPage() {
  return (
    <main className={column}>
      <Suspense>
        <NewWish />
      </Suspense>
    </main>
  );
}

async function NewWish() {
  const account = await getAccount(await createClient());
  if (!account) redirect("/login");
  const today = kstDate(new Date());
  return (
    <section className="flex flex-1 flex-col gap-5 bg-page px-5 pt-6 text-ink">
      <Link href="/" aria-label="뒤로" className="-ml-1 flex size-10 items-center">
        <BackIcon className="size-6" />
      </Link>
      <div className="flex flex-col gap-2">
        <p className={eyebrow}>New wish</p>
        <h1 className={pageTitle}>갖고 싶은 것을 알려 주세요</h1>
        <p className="text-sm text-muted">값이 정해진 물건이나 티켓만 위시가 돼요.</p>
      </div>
      <WishForm minDate={addDays(today, 1)} maxDate={addDays(today, REVEAL_MAX_DAYS)} />
    </section>
  );
}

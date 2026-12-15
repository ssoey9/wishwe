import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getAccount } from "@/lib/account";
import { toLook } from "@/lib/look";
import { getOrnaments } from "@/lib/season";
import { unlockHats } from "@/lib/room";
import { createClient } from "@/lib/supabase/server";
import { column } from "../_components/ui";
import { ClosetDrawer } from "./closet-drawer";

// `/closet` 꾸미기 서랍 (FR-05). 위에는 방과 깜고가 그대로 보이고 아래에서 서랍이 올라온다.
export default function ClosetPage() {
  return (
    <main className={column}>
      <Suspense>
        <Closet />
      </Suspense>
    </main>
  );
}

async function Closet() {
  const supabase = await createClient();
  if (!(await supabase.auth.getClaims()).data) redirect("/login");
  await unlockHats(supabase); // 서랍을 열 때 새로 받을 모자를 먼저 옷장에 넣는다
  const account = await getAccount(supabase);
  if (!account) redirect("/login");
  return <ClosetDrawer saved={toLook(account)} closet={account.closet} ornaments={await getOrnaments(supabase, account.id)} />;
}

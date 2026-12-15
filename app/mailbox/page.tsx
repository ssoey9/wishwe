import { Suspense } from "react";
import { redirect } from "next/navigation";
import Link from "next/link";
import { getAccount } from "@/lib/account";
import { PAPERS, PROPS } from "@/lib/letter";
import { countLetters, readLetters, type Letter } from "@/lib/letters";
import { createClient } from "@/lib/supabase/server";
import { BackIcon } from "../_components/icons";
import { card, column, eyebrow, pageTitle, secondaryButton } from "../_components/ui";

// `/mailbox` 우편함 (FR-16). 공개일 0시(KST) 전에는 편지 수만 보이고, 본문은 서버가 주지 않는다. 공개 후에는 위시별로 모아 본다.
export default function MailboxPage() {
  return (
    <main className={column}>
      <Suspense>
        <Mailbox />
      </Suspense>
    </main>
  );
}

async function Mailbox() {
  const supabase = await createClient();
  const account = await getAccount(supabase);
  if (!account) redirect("/login");
  const { data, error } = await supabase.from("wishes").select("id, title, reveal_at").order("reveal_at", { ascending: false });
  if (error) throw new Error(error.message);
  const boxes = await Promise.all(
    (data ?? []).map(async (w) => {
      const count = await countLetters(supabase, w.id);
      const letters: Letter[] | null = await readLetters(supabase, w.id).catch(() => null); // 봉인이면 null
      return { ...w, count, letters };
    }),
  );
  return (
    <section className="flex flex-1 flex-col gap-5 bg-page px-5 pb-10 pt-6 text-ink">
      <Link href="/" aria-label="뒤로" className="-ml-1 flex size-10 items-center">
        <BackIcon className="size-6" />
      </Link>
      <div className="flex flex-col gap-2">
        <p className={eyebrow}>Mailbox</p>
        <h1 className={pageTitle}>우편함</h1>
      </div>
      {boxes.length === 0 && <p className="text-sm text-muted">아직 위시가 없어요.</p>}
      {boxes.map((box) => (
        <section key={box.id} data-testid="mailbox" className={`${card} flex flex-col gap-3`}>
          <h2 className="font-bold">
            {box.reveal_at.slice(0, 4)}년 · {box.title}
          </h2>
          {box.letters ? (
            box.letters.length === 0 ? (
              <p className="text-sm text-muted">받은 편지가 없어요</p>
            ) : (
              box.letters.map((l) => (
                <article key={l.id} data-testid="letter" className="rounded-2xl bg-panel p-4 text-sm">
                  <p className="text-muted">
                    {l.author} · {PAPERS.find((p) => p.id === l.paper)?.name}
                    {l.props.length > 0 && ` · ${l.props.map((id) => PROPS.find((p) => p.id === id)?.name).join(", ")}`}
                  </p>
                  <p className="whitespace-pre-wrap pt-2">{l.body}</p>
                </article>
              ))
            )
          ) : (
            <p data-testid="letters-sealed" className="text-sm text-muted">
              편지 {box.count}통이 봉인돼 있어요. 공개일 0시에 열려요.
            </p>
          )}
          {box.letters && (
            <Link href={`/w/${box.id}/open`} className={secondaryButton}>
              선물 상자 열기
            </Link>
          )}
        </section>
      ))}
    </section>
  );
}

import { GUESTBOOK_BOARD, readGuestbook, type Entry } from "@/lib/guestbook";
import type { SupabaseClient } from "@supabase/supabase-js";
import { moderateGuestbook } from "../actions";
import { GuestbookForm } from "./guestbook-form";
import { roomCard, textButton } from "./ui";

function EntryRow({ entry, mine }: { entry: Entry; mine: boolean }) {
  return (
    <li data-testid="guestbook-entry" className="flex items-center gap-2 text-sm">
      <span className="size-8 shrink-0 bg-contain bg-center bg-no-repeat" style={{ backgroundImage: `url(/assets/letter/prop_${entry.sticker}.png)` }} />
      <span className="min-w-0 flex-1 break-words">
        <strong>{entry.author}</strong> {entry.body}
      </span>
      <form action={moderateGuestbook.bind(null, entry.id, mine ? "hide" : "report")}>
        <button className={textButton}>{mine ? "숨기기" : "신고"}</button>
      </form>
    </li>
  );
}

/**
 * 방명록 보드(FR-22). 최근 12개가 보이고 나머지는 '전체 보기'로 펼친다. 주인은 숨기고, 방문자는 신고한다.
 * 쓰기는 방문자만(주인은 자기 방에 쓰지 않는다). 방을 볼 수 없으면 읽기가 빈 목록이다.
 */
export async function Guestbook({ supabase, ownerId, isOwner }: { supabase: SupabaseClient; ownerId: string; isOwner: boolean }) {
  const entries = await readGuestbook(supabase, ownerId);
  return (
    <section data-testid="guestbook" className={`${roomCard} flex flex-col gap-3`}>
      <div className="flex items-center gap-2">
        <span className="aspect-[280/200] w-12 bg-contain bg-center bg-no-repeat" style={{ backgroundImage: "url(/assets/room/board_01.png)" }} />
        <h2 className="font-bold">방명록</h2>
      </div>
      {entries.length === 0 ? (
        <p className="text-sm text-muted">아직 남긴 흔적이 없어요.</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {entries.slice(0, GUESTBOOK_BOARD).map((e) => (
            <EntryRow key={e.id} entry={e} mine={isOwner} />
          ))}
        </ul>
      )}
      {entries.length > GUESTBOOK_BOARD && (
        <details>
          <summary className={textButton}>전체 보기 ({entries.length})</summary>
          <ul className="mt-2 flex flex-col gap-2">
            {entries.slice(GUESTBOOK_BOARD).map((e) => (
              <EntryRow key={e.id} entry={e} mine={isOwner} />
            ))}
          </ul>
        </details>
      )}
      {!isOwner && <GuestbookForm ownerId={ownerId} />}
    </section>
  );
}

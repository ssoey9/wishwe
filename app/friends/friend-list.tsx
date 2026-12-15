import Link from "next/link";
import { isFace } from "@/lib/look";
import type { FriendRow } from "@/lib/friends";
import { FaceAvatar } from "../_components/face-avatar";
import { card, smallButton, textButton } from "../_components/ui";
import { friendAction } from "../actions";

function Op({ user, op, label, className = smallButton }: { user: string; op: string; label: string; className?: string }) {
  return (
    <form action={friendAction}>
      <input type="hidden" name="user" value={user} />
      <input type="hidden" name="op" value={op} />
      <button className={className}>{label}</button>
    </form>
  );
}

/** 받은 요청 · 보낸 요청 · 친구 목록(FR-20). 서로 수락해야 친구 목록에 오른다. */
export function FriendList({ rows }: { rows: FriendRow[] }) {
  const of = (kind: FriendRow["kind"]) => rows.filter((r) => r.kind === kind);
  const face = (r: FriendRow) => <FaceAvatar look={{ face: isFace(r.face) ? r.face : "default", hatId: r.hatId }} size={46} />;
  return (
    <>
      {of("incoming").length > 0 && (
        <section data-testid="friend-incoming" className={`${card} flex flex-col gap-3`}>
          <h2 className="font-bold">받은 요청</h2>
          {of("incoming").map((r) => (
            <div key={r.id} className="flex items-center gap-3">
              {face(r)}
              <span className="min-w-0 flex-1 truncate font-bold">{r.nickname}</span>
              <Op user={r.id} op="accept" label="수락" />
              <Op user={r.id} op="decline" label="거절" />
            </div>
          ))}
        </section>
      )}
      {of("outgoing").length > 0 && (
        <section data-testid="friend-outgoing" className={`${card} flex flex-col gap-3`}>
          <h2 className="font-bold">보낸 요청</h2>
          {of("outgoing").map((r) => (
            <div key={r.id} className="flex items-center gap-3">
              {face(r)}
              <span className="min-w-0 flex-1 truncate font-bold">{r.nickname}</span>
              <span className="text-sm text-muted">수락을 기다려요</span>
            </div>
          ))}
        </section>
      )}
      <section data-testid="friend-list" className={`${card} flex flex-col gap-3`}>
        <h2 className="font-bold">친구 {of("friend").length}명</h2>
        {of("friend").length === 0 && <p className="text-sm text-muted">서로 수락하면 친구 목록에 올라요.</p>}
        {of("friend").map((r) => (
          <div key={r.id} data-testid="friend-row" className="flex items-center gap-3">
            {face(r)}
            <span className="min-w-0 flex-1 truncate font-bold">{r.nickname}</span>
            <Link href={`/room/${r.id}`} className={smallButton}>
              방 놀러가기
            </Link>
            <Op user={r.id} op="block" label="차단" className={textButton} />
          </div>
        ))}
      </section>
    </>
  );
}

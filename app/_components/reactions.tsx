import type { SupabaseClient } from "@supabase/supabase-js";
import { getReactions, REACTIONS } from "@/lib/reactions";
import { reactToWish } from "../actions";
import { selectable } from "./ui";

/** 위시 카드 아래 리액션 3종과 수(FR-23). 주인은 수만 본다. 누가 눌렀는지는 없다. */
export async function Reactions({ supabase, wishId, isOwner }: { supabase: SupabaseClient; wishId: string; isOwner: boolean }) {
  const counts = await getReactions(supabase, wishId);
  return (
    <div data-testid="reactions" className="grid grid-cols-3 gap-2">
      {REACTIONS.map(({ id, emoji, name }) => {
        const c = counts.find((r) => r.kind === id);
        return (
          <form key={id} action={reactToWish.bind(null, wishId, id)}>
            <button disabled={isOwner} aria-pressed={c?.mine ?? false} className={`flex h-11 w-full items-center justify-center gap-1 rounded-full bg-surface text-xs text-ink ${selectable(c?.mine ?? false)}`}>
              <span aria-hidden>{emoji}</span>
              {name} <span data-testid={`reaction-${id}`}>{c?.n ?? 0}</span>
            </button>
          </form>
        );
      })}
    </div>
  );
}

import type { WishCard as Wish } from "@/lib/wishes";
import { gaugeOf } from "@/lib/give";
import { ownerShareOf } from "@/lib/wish";
import { roomCard } from "./ui";

const won = (n: number) => `${n.toLocaleString("ko-KR")}원`;

/** 방에 걸린 위시 카드. 진행률(%)만 보이고, 합계·참여자 수(stats)는 주인에게만 내려온다. 개별 금액은 없다. */
export function WishCard({ wish, nickname, stats }: { wish: Wish; nickname: string; stats?: { total: number; participants: number } | null }) {
  const gauge = gaugeOf(wish.progress);
  const [, month, day] = wish.revealAt.split("-").map(Number);
  return (
    <section data-testid="wish-card" className={`${roomCard} flex flex-col gap-3`}>
      <div className="flex items-center gap-3">
        <div
          role="img"
          aria-label={wish.title}
          className="size-16 shrink-0 rounded-2xl bg-track bg-cover bg-center"
          style={wish.imageUrl ? { backgroundImage: `url(${JSON.stringify(wish.imageUrl)})` } : undefined}
        />
        <div className="min-w-0 flex-1">
          <h2 data-testid="wish-title" className="break-keep font-bold">
            {wish.title}
          </h2>
          <p className="text-sm text-muted">
            {month}월 {day}일에 공개돼요
          </p>
        </div>
      </div>
      <dl className="grid grid-cols-3 gap-2 text-sm">
        <div>
          <dt className="text-muted">상품가</dt>
          <dd data-testid="wish-price">{won(wish.price)}</dd>
        </div>
        <div>
          <dt className="text-muted">친구 목표</dt>
          <dd data-testid="wish-goal" className="font-bold">
            {won(wish.goal)}
          </dd>
        </div>
        <div>
          <dt className="text-muted">내 몫</dt>
          <dd data-testid="wish-owner-share">{won(ownerShareOf(wish.price))}</dd>
        </div>
      </dl>
      <div role="progressbar" aria-label="모인 정도" aria-valuenow={wish.progress} aria-valuemin={0} aria-valuemax={100} className="flex h-2 overflow-hidden rounded-full">
        <div data-testid="gauge-ink" className="h-full bg-ink" style={{ width: `${gauge.ink}%` }} />
        <div
          data-testid="gauge-hatch"
          className="h-full"
          style={{ width: `${gauge.hatch}%`, backgroundImage: "repeating-linear-gradient(135deg, var(--color-track) 0 2px, transparent 2px 5px)" }}
        />
        <div data-testid="gauge-owner" className="h-full bg-accent" style={{ width: `${gauge.owner}%` }} />
      </div>
      <p data-testid="wish-progress" className="text-sm text-muted">
        모인 {wish.progress}%{stats && ` (${won(stats.total)}) · ${stats.participants}명 참여`}
      </p>
      <p className="text-sm text-muted">30%는 {nickname}이 직접</p>
    </section>
  );
}

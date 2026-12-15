import type { ReactNode } from "react";
import type { Look } from "@/lib/look";
import { ORNAMENT_MAX, ornamentImage, seasonOf, treeImage } from "@/lib/season";
import { Kkamgo } from "./kkamgo";

const prop = (src: string) => ({ backgroundImage: `url(${src})` });

/** 나무 칸에 대한 %로 잡은 장식 자리 12곳(위에서 아래로). */
const ORNAMENT_SLOTS: readonly (readonly [number, number])[] = [
  [48, 18], [38, 28], [58, 30], [30, 40], [48, 40], [66, 42], [24, 52], [40, 54], [56, 54], [72, 56], [32, 64], [62, 66],
];

/**
 * 스포트라이트 방(FR-03). 홈, 꾸미기 서랍, 친구가 보는 방이 모두 이 컴포넌트에 같은 look을 넣어 그린다.
 * 벽·바닥·빛은 CSS(app/globals.css의 .room), 물건과 깜고는 PNG다. 자리는 무대 크기에 대한 %로 잡는다.
 * solo면 나무·우편함·방명록 없이 깜고만 크게 놓는다(친구 방, DESIGN 7장). header는 벽 위에 얹는 머리말(로고, 뒤로 가기와 제목), children은 방 아래로 이어지는 카드나 서랍이다.
 */
export function Room({ look, header, solo, ornaments = 0, children }: { look: Look; header: ReactNode; solo?: boolean; ornaments?: number; children?: ReactNode }) {
  const season = seasonOf(new Date());
  const shown = Math.min(Math.max(ornaments, 0), ORNAMENT_MAX);
  return (
    <div data-testid="room" data-bg={look.bg} className="room flex flex-1 flex-col bg-(--floor)">
      <div className="room-stage relative aspect-[390/430] overflow-hidden">
        {/* 천장 전등 → 빛줄기 → 바닥에 고인 빛 */}
        <div className="absolute left-[62%] top-0 h-[20%] w-0.5 -translate-x-1/2 bg-ink" />
        <div className="absolute left-[62%] top-[20%] aspect-[2/1] w-[11%] -translate-x-1/2 rounded-t-full bg-ink" />
        <div className="absolute left-[62%] top-[25%] h-[1%] w-[9%] -translate-x-1/2 rounded-full bg-(--spot)" />
        <div className="room-beam absolute left-[36%] top-[26%] h-[63%] w-[58%]" />
        <div className="room-spot absolute bottom-[5%] left-[36%] h-[13%] w-[58%]" />
        {!solo && (
          <>
            {/* 계절 나무와 장식(FR-26), 방명록 보드(자리 표시, T07), 우편함(T05) */}
            <div data-testid="tree" data-season={season} data-ornaments={shown} className="absolute bottom-[16%] left-[4%] aspect-[357/557] w-[37%] bg-contain bg-no-repeat" style={prop(treeImage(season))}>
              {ORNAMENT_SLOTS.slice(0, shown).map(([x, y], i) => (
                <span key={i} className="absolute aspect-square w-[14%] -translate-x-1/2 -translate-y-1/2 bg-contain bg-no-repeat" style={{ left: `${x}%`, top: `${y}%`, ...prop(ornamentImage(season)) }} />
              ))}
            </div>
            <div className="absolute left-[38%] top-[31%] aspect-[280/200] w-[14%] bg-contain bg-no-repeat" style={prop("/assets/room/board_01.png")} />
            <div className="absolute bottom-[14%] right-[2%] aspect-[270/331] w-[13%] bg-contain bg-no-repeat" style={prop("/assets/room/mailbox_01.png")} />
          </>
        )}
        <Kkamgo look={look} large={solo} />
        <div className="absolute inset-x-0 top-0 px-5 pt-6 text-(color:--room-ink)">{header}</div>
      </div>
      {children}
    </div>
  );
}

/** 홈의 로고. 기울인 세리프는 로고와 큰 숫자에만 쓴다(DESIGN.md 4장). */
export const logo = "font-serif text-[28px] italic";

"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { KKAMGO_STATE_LABEL, kkamgoView } from "@/lib/kkamgo";
import type { Look } from "@/lib/look";
import { KkamgoFigure } from "./kkamgo-figure";

const REDUCED_MOTION = "(prefers-reduced-motion: reduce)";

function subscribe(onChange: () => void) {
  const query = window.matchMedia(REDUCED_MOTION);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

// 눈을 뜨고 있는 표정만 깜빡인다. 나머지 표정은 눈이 이미 감겨 있다.
const BLINKS = new Set<Look["face"]>(["default", "pout"]);

/**
 * 방 안의 깜고. 경과 시간을 재서 lib/kkamgo.ts의 순수 함수에 넘기고 그 결과를 그린다(FR-04).
 * prefers-reduced-motion이거나 가만히 있는 포즈면 시계를 돌리지 않는다. 서버에서도 정지 이미지로 그린다.
 */
export function Kkamgo({ look, large }: { look: Look; large?: boolean }) {
  const reducedMotion = useSyncExternalStore(
    subscribe,
    () => window.matchMedia(REDUCED_MOTION).matches,
    () => true,
  );
  const moving = !reducedMotion && look.pose === 1;
  const elapsed = useRef(0);
  const [t, setT] = useState(0);

  useEffect(() => {
    if (!moving) return;
    // 화면이 가려졌다 돌아오면(Activity) 멈춘 데서 이어 간다.
    const start = performance.now() - elapsed.current * 1000;
    const timer = setInterval(() => {
      elapsed.current = (performance.now() - start) / 1000;
      setT(elapsed.current);
    }, 100);
    return () => clearInterval(timer);
  }, [moving]);

  const view = kkamgoView(t, look.pose, reducedMotion);
  const walking = view.state === "walk" || view.state === "walkBack";
  const eyes = view.state === "doze" || BLINKS.has(look.face) ? view.eyes : "open";
  const greeting = view.state === "look" || (view.state === "still" && view.frame === "stand");
  const label = view.state === "still" ? "깜고" : `깜고 · ${KKAMGO_STATE_LABEL[view.state]}`;

  return (
    <div
      data-testid="kkamgo"
      data-state={view.state}
      data-frame={view.frame}
      className={`absolute bottom-[10%] ${large ? "w-[48%]" : "w-[32%]"} -translate-x-1/2 transition-[left] duration-100 ease-linear motion-reduce:transition-none`}
      style={{ left: `${50 + view.x * 28}%` }}
    >
      <KkamgoFigure
        look={look}
        frame={view.frame}
        walking={walking}
        eyes={eyes}
        label={label}
        className={view.flip ? "-scale-x-100" : ""}
      />
      {greeting && (
        <p className="bubble absolute bottom-[112%] right-[55%] whitespace-nowrap rounded-2xl bg-surface px-3 py-2 text-sm text-ink">
          왔어? 반가워
        </p>
      )}
      {view.zzz && (
        <span
          data-testid="zzz"
          className="zzz absolute right-[-4%] top-[-22%] block aspect-square w-[20%] bg-contain bg-no-repeat"
          style={{ backgroundImage: "url(/assets/kkamgo/zzz_01.png)" }}
        />
      )}
    </div>
  );
}

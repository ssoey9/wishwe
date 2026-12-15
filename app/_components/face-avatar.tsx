import type { Look } from "@/lib/look";
import { KkamgoFigure } from "./kkamgo-figure";

/**
 * 프로필 얼굴(FR-25): 깜고의 얼굴만(모자 포함) 둥근 사각형에 담는다.
 * 방의 깜고와 같은 그림을 얼굴 쪽으로 키워서 자른다.
 * 크기는 DESIGN.md 5장: 목록 46, 표정 고르기 56, 프로필 카드 88.
 */
export function FaceAvatar({ look, size, className = "" }: { look: Pick<Look, "face" | "hatId">; size: number; className?: string }) {
  return (
    <span
      data-testid="face-avatar"
      className={`relative block shrink-0 overflow-hidden rounded-[30%] bg-panel ${className}`}
      style={{ width: size, height: size }}
    >
      <KkamgoFigure look={look} className="absolute left-[-15.2%] top-0 w-[130.5%]" />
    </span>
  );
}

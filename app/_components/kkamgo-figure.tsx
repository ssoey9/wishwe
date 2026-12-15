import { KKAMGO_FRAMES, type KkamgoFrame, type KkamgoView } from "@/lib/kkamgo";
import { faceImages, type Look } from "@/lib/look";

// 몸 프레임마다 머리 칸을 얹는 높이(칸 높이에 대한 %). scripts/cut-assets.py가 재서 출력한 값이다.
const HEAD_TOP: Record<KkamgoFrame, number> = {
  walk1: -21.2,
  stand: -21.5,
  walk2: -21.0,
  stand2: -21.0,
  crouch: -12.5,
  air: -24.8,
  land: -12.2,
  sit: -8.2,
};

const image = (src: string) => ({ backgroundImage: `url(${src})` });
const hidden = (show: boolean) => (show ? "sprite" : "sprite opacity-0");

type Props = {
  look: Pick<Look, "face" | "hatId">;
  frame?: KkamgoFrame;
  /** 걷는 네 프레임에서는 진행 방향으로 몸을 틀어 그린다. */
  walking?: boolean;
  /** 눈 깜빡임·졸기를 그릴 때만 준다. 주면 감은 눈 그림도 미리 올려 둔다. */
  eyes?: KkamgoView["eyes"];
  /** 그림에 이름을 붙일 때만 준다(방의 깜고). 버튼 안의 얼굴처럼 옆에 글자가 있으면 주지 않는다. */
  label?: string;
  className?: string;
};

/**
 * 깜고 한 장: 옷 입은 몸(스프라이트) 위에 얼굴과 모자를 겹친다.
 * 얼굴 그림은 "머리 칸"에, 모자 그림은 그보다 사방으로 큰 칸에 미리 자리를 맞춰 잘라 두었다(scripts/cut-assets.py).
 * 눈은 몸의 머리에 묶여 있고 모자와는 따로 맞춘다.
 */
export function KkamgoFigure({ look, frame = "stand", walking = false, eyes, label, className = "" }: Props) {
  const { face, hat } = faceImages(look);
  // 정면 8칸 뒤에 좌우 걷기 4칸을 이어 두어 상태가 바뀌어도 이미지 URL은 유지된다.
  const column = KKAMGO_FRAMES.indexOf(frame) + (walking ? KKAMGO_FRAMES.length : 0);
  const frameCount = KKAMGO_FRAMES.length + 4;
  return (
    <span role={label ? "img" : undefined} aria-label={label} className={`relative block aspect-[360/400] ${className}`}>
      <span
        className="absolute inset-0 bg-no-repeat"
        style={{
          ...image("/assets/kkamgo/motion_02.png"),
          backgroundSize: `${frameCount * 100}% 100%`,
          backgroundPosition: `${(column / (frameCount - 1)) * 100}% 0`,
        }}
      />
      <span className="absolute left-[-5.56%] aspect-square w-[111.11%]" style={{ top: `${HEAD_TOP[frame]}%` }}>
        <span data-part="face" className={hidden(!eyes || eyes === "open")} style={image(face)} />
        {eyes && (
          <>
            <span className={hidden(eyes === "half")} style={image("/assets/kkamgo/blink_01.png")} />
            <span className={hidden(eyes === "closed")} style={image("/assets/kkamgo/blink_02.png")} />
          </>
        )}
        {/* 모자 칸은 머리 칸보다 사방으로 40% 크다(scripts/cut-assets.py의 HAT_PAD 160 / HEAD 400) */}
        <span data-part="hat" className="sprite" style={{ ...image(hat), inset: "-40%" }} />
      </span>
    </span>
  );
}

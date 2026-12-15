// DESIGN.md 5장의 공통 구성 요소. 화면마다 같은 클래스 묶음을 다시 쓰지 않도록 한곳에 둔다.

/** 화면 틀: 430px 열을 가운데에 둔다(DESIGN 2장). */
export const column = "mx-auto flex w-full max-w-[430px] flex-1 flex-col";

/** 주 버튼: 한 화면에 하나. */
export const primaryButton = "flex h-[54px] w-full items-center justify-center rounded-full bg-ink font-bold text-surface";
/** 보조 버튼: 흰 알약에 아이콘 + 글자. */
export const secondaryButton = "flex h-[54px] w-full items-center justify-center gap-2 rounded-full bg-surface font-bold text-ink";
/** 작은 버튼: 흰 알약에 line 테두리. */
export const smallButton =
  "flex h-11 shrink-0 items-center justify-center rounded-full border border-line bg-surface px-4 text-sm font-bold text-ink";
/** 글자 버튼 */
export const textButton = "text-sm font-bold text-muted";

/** 주 행동 버튼을 화면 아래에 고정하는 자리(DESIGN 2장). */
export const bottomBar = "fixed inset-x-0 bottom-0 mx-auto w-full max-w-[430px] px-5 pb-5";

export const card = "rounded-[28px] bg-surface p-5";
/** 방 위의 카드: 흰색을 반투명하게 깔아 벽 색이 비친다(DESIGN 3장). */
export const roomCard = "rounded-[28px] bg-surface/65 p-4";

/** 영문 머리글 */
export const eyebrow = "text-[11px] font-bold uppercase tracking-widest text-muted";
export const pageTitle = "break-keep text-[26px] font-bold";

/** 고르는 칸·칩: 고른 것은 ink 2px 테두리(색은 바꾸지 않는다). */
export const selectable = (selected: boolean) => (selected ? "border-2 border-ink font-bold" : "border-2 border-transparent");

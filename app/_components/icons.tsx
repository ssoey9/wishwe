// 가는 선 아이콘(DESIGN.md 5장: 굵기 약 1.5px, 모서리 둥글게). 아이콘 묶음이 정해지기 전까지 직접 그린다.
import type { ReactNode } from "react";

function Icon({ children, className = "size-5" }: { children: ReactNode; className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      {children}
    </svg>
  );
}

type Props = { className?: string };

export const BackIcon = (props: Props) => (
  <Icon {...props}>
    <path d="M15 5l-7 7 7 7" />
  </Icon>
);

export const HatIcon = (props: Props) => (
  <Icon {...props}>
    <path d="M5 17a7 7 0 0 1 14 0" />
    <path d="M3 17h18" />
  </Icon>
);

export const LockIcon = (props: Props) => (
  <Icon {...props}>
    <rect x="6" y="11" width="12" height="9" rx="2" />
    <path d="M9 11V8a3 3 0 0 1 6 0v3" />
  </Icon>
);

export const CheckIcon = (props: Props) => (
  <Icon {...props}>
    <path d="M6 12.5l4 4 8-9" />
  </Icon>
);

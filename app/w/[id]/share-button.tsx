"use client";

import { useState } from "react";
import { secondaryButton } from "../../_components/ui";

/** 공유 링크 보내기: 공유 시트가 있으면 그것을, 없으면 링크를 복사한다. */
export function ShareButton({ path }: { path: string }) {
  const [copied, setCopied] = useState(false);
  async function share() {
    const url = new URL(path, location.origin).href;
    if (navigator.share) {
      try {
        await navigator.share({ url });
        return;
      } catch {
        // 공유를 닫았으면 복사로 이어 간다
      }
    }
    await navigator.clipboard.writeText(url);
    setCopied(true);
  }
  return (
    <button type="button" onClick={share} className={secondaryButton}>
      {copied ? "링크를 복사했어요" : "친구에게 공유하기"}
    </button>
  );
}

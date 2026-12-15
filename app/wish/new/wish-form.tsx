"use client";

import { useActionState, useState, useTransition } from "react";
import { goalOf, ownerShareOf, PRICE_MAX, PRICE_MIN } from "@/lib/wish";
import { payCodeTooLong } from "@/lib/pay-link";
import { fetchProduct, registerWish } from "../../actions";
import { bottomBar, primaryButton, smallButton } from "../../_components/ui";

const input = "h-[54px] rounded-full border border-line bg-surface px-5 text-base text-ink";
const label = "flex flex-col gap-2 text-sm text-muted";
const won = (n: number) => `${n.toLocaleString("ko-KR")}원`;

/** 위시 등록 폼. 링크를 가져오면 이름·가격·사진을 채우고, 못 가져와도 직접 입력으로 등록한다(FR-09). */
export function WishForm({ minDate, maxDate }: { minDate: string; maxDate: string }) {
  const [error, formAction, pending] = useActionState(registerWish, null);
  const [productUrl, setProductUrl] = useState("");
  const [title, setTitle] = useState("");
  const [price, setPrice] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [revealAt, setRevealAt] = useState("");
  const [payLink, setPayLink] = useState("");
  const [notice, setNotice] = useState<string | null>(null);
  const [fetching, startFetch] = useTransition();

  function load() {
    setNotice(null);
    startFetch(async () => {
      const info = await fetchProduct(productUrl).catch(() => null);
      if (!info) return setNotice("정보를 가져오지 못했어요. 직접 입력해 주세요");
      if (info.title) setTitle(info.title);
      if (info.price) setPrice(String(info.price));
      if (info.imageUrl) setImageUrl(info.imageUrl);
      setNotice("가져왔어요. 가격이 맞는지 꼭 확인해 주세요");
    });
  }

  const value = Number(price);
  const valid = Number.isInteger(value) && value >= PRICE_MIN && value <= PRICE_MAX;

  return (
    <form action={formAction} onReset={() => setPayLink("")} className="flex flex-col gap-4 pb-40">
      <label className={label}>
        상품 링크
        <div className="flex gap-2">
          <input name="productUrl" type="url" value={productUrl} onChange={(e) => setProductUrl(e.target.value)} placeholder="https://" className={`${input} min-w-0 flex-1`} />
          <button type="button" onClick={load} disabled={fetching || !productUrl} className={smallButton}>
            {fetching ? "가져오는 중" : "가져오기"}
          </button>
        </div>
      </label>
      {notice && (
        <p role="status" className="text-sm text-muted">
          {notice}
        </p>
      )}
      <label className={label}>
        이름
        <input name="title" required maxLength={60} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="갖고 싶은 물건" className={input} />
      </label>
      <label className={label}>
        가격(원)
        <input name="price" type="number" inputMode="numeric" required min={PRICE_MIN} max={PRICE_MAX} value={price} onChange={(e) => setPrice(e.target.value)} placeholder="10,000 ~ 2,000,000" className={input} />
      </label>
      {valid && (
        <p data-testid="goal-preview" className="rounded-[28px] bg-accent-soft p-4 text-sm">
          친구들이 채울 목표 <strong>{won(goalOf(value))}</strong> · 내 몫 {won(ownerShareOf(value))}
        </p>
      )}
      <label className={label}>
        사진 주소
        <input name="imageUrl" type="url" value={imageUrl} onChange={(e) => setImageUrl(e.target.value)} placeholder="https://" className={input} />
      </label>
      <label className={label}>
        공개일
        <input name="revealAt" type="date" required min={minDate} max={maxDate} value={revealAt} onChange={(e) => setRevealAt(e.target.value)} className={input} />
      </label>
      <label className={label}>
        카카오페이 송금 링크 (선택)
        <input name="payLink" type="url" onChange={(e) => setPayLink(e.target.value)} placeholder="https://qr.kakaopay.com/…" className={input} />
      </label>
      <p className="text-sm text-muted">받을 금액은 비워 두고 복사해 주세요</p>
      {payCodeTooLong(payLink) && (
        <p data-testid="pay-link-warning" className="text-sm text-accent-ink">
          금액이 들어간 링크일 수 있어요. 받을 금액을 비우고 다시 복사해 주세요
        </p>
      )}
      {error && (
        <p role="alert" className="text-sm text-accent-ink">
          {error}
        </p>
      )}
      <div className={bottomBar}>
        <button disabled={pending} className={primaryButton}>
          위시 등록하기
        </button>
      </div>
    </form>
  );
}

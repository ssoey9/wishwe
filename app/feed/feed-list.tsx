"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { isFace } from "@/lib/look";
import { FaceAvatar } from "../_components/face-avatar";
import { card } from "../_components/ui";
import { loadFeed, type FeedItem } from "../actions";

/** 피드 카드 목록(FR-21). 맨 아래가 보이면 다음 20개를 읽는다. 카드를 누르면 그 친구 방으로 간다. */
export function FeedList({ first, next: firstNext }: { first: FeedItem[]; next: string | null }) {
  const [cards, setCards] = useState(first);
  const [next, setNext] = useState(firstNext);
  const end = useRef<HTMLDivElement>(null);
  const loading = useRef(false);

  useEffect(() => {
    if (!next || !end.current) return;
    const observer = new IntersectionObserver(async ([entry]) => {
      if (!entry.isIntersecting || loading.current) return;
      loading.current = true;
      const page = await loadFeed(next);
      setCards((current) => [...current, ...page.cards]);
      setNext(page.next);
      loading.current = false;
    });
    observer.observe(end.current);
    return () => observer.disconnect();
  }, [next]);

  return (
    <>
      <ul className="flex flex-col gap-3">
      {cards.map((c) => (
        <li key={c.key}>
          <Link href={`/room/${c.ownerId}`} data-testid="feed-card" className={`${card} flex items-center gap-3`}>
            <FaceAvatar look={{ face: isFace(c.face) ? c.face : "default", hatId: c.hatId }} size={46} />
            <span className="min-w-0 flex-1">
              <span className="block break-keep font-bold">{c.text}</span>
              {c.sub && <span className="block truncate text-sm text-muted">{c.sub}</span>}
            </span>
            <span className="shrink-0 text-xs text-muted">{c.ago}</span>
          </Link>
        </li>
      ))}
      </ul>
      <div ref={end} aria-hidden />
    </>
  );
}

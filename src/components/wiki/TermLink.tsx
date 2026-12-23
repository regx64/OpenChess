"use client";

import Link from "next/link";
import { useEffect, useId, useState } from "react";

/** 풀이 상자의 최대 폭과 화면 가장자리 여백(px) */
const WIDTH = 288;
const MARGIN = 8;

/** 링크 바로 아래(자리가 없으면 위)에, 화면 밖으로 나가지 않게 놓을 자리 */
function placeNear(link: Element): React.CSSProperties {
  // 줄이 바뀌어 둘로 나뉜 링크는 첫 조각을 기준으로 함
  const rect = link.getClientRects()[0];
  const { clientWidth, clientHeight } = document.documentElement;
  const width = Math.min(WIDTH, clientWidth - MARGIN * 2);
  const left = Math.min(
    Math.max(rect.left, MARGIN),
    clientWidth - width - MARGIN,
  );
  return rect.bottom > clientHeight * 0.7
    ? { left, maxWidth: width, bottom: clientHeight - rect.top }
    : { left, maxWidth: width, top: rect.bottom };
}

/**
 * 용어 문서로 가는 링크. 마우스를 올리거나 키보드로 선택하면 풀이를 보여 줍니다.
 * 터치로는 풀이 없이 바로 문서로 이동합니다.
 */
export default function TermLink({
  href,
  summary,
  children,
}: {
  href: string;
  summary: string;
  children: React.ReactNode;
}) {
  const id = useId();
  const [place, setPlace] = useState<React.CSSProperties | null>(null);
  const open = place !== null;

  // 화면에 고정해 띄우므로 스크롤하면 닫음
  useEffect(() => {
    if (!open) return;
    const close = () => setPlace(null);
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") close();
    };
    window.addEventListener("scroll", close, { capture: true, passive: true });
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("scroll", close, { capture: true });
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  return (
    <span
      onPointerEnter={({ pointerType, currentTarget }) => {
        if (pointerType === "mouse") {
          setPlace(placeNear(currentTarget.firstElementChild!));
        }
      }}
      onPointerLeave={() => setPlace(null)}
    >
      <Link
        href={href}
        aria-describedby={id}
        className="font-[inherit] decoration-dotted underline-offset-4"
        onFocus={({ currentTarget }) => {
          if (currentTarget.matches(":focus-visible")) {
            setPlace(placeNear(currentTarget));
          }
        }}
        onBlur={() => setPlace(null)}
      >
        {children}
      </Link>
      {/* py-1.5: 링크와 풀이 사이로 마우스를 옮겨도 닫히지 않게 이어 줌 */}
      <span
        id={id}
        role="tooltip"
        hidden={!open}
        style={place ?? undefined}
        className="fixed z-50 py-1.5"
      >
        <span className="block rounded-md border bg-popover px-3 py-2 text-sm font-normal leading-relaxed text-popover-foreground shadow-md">
          {summary}
        </span>
      </span>
    </span>
  );
}

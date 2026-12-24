"use client";

import React, { useEffect, useId, useRef, useState } from "react";
import { Search } from "lucide-react";
import { Input } from "./ui/input";
import { cn } from "@/lib/utils";

/** 검색 결과 한 줄 */
export interface SearchOption {
  key: string;
  content: React.ReactNode;
  onSelect: () => void;
}

export interface SearchGroup {
  /** 묶음 제목 (없으면 표시하지 않음) */
  label?: string;
  options: SearchOption[];
  /** 결과 대신 보여 줄 안내 (예: 불러오는 중) */
  message?: string;
}

interface SearchBoxProps {
  /** 검색창이 하는 일 (화면 읽기 프로그램용) */
  label: string;
  placeholder: string;
  query: string;
  onQueryChange: (query: string) => void;
  groups: SearchGroup[];
  className?: string;
  autoFocus?: boolean;
}

/** 입력창과 결과 목록. 키보드(↑ ↓ Enter Esc)와 터치로 고릅니다 */
export default function SearchBox({
  label,
  placeholder,
  query,
  onQueryChange,
  groups,
  className,
  autoFocus,
}: SearchBoxProps) {
  const id = useId();
  const [activeIndex, setActiveIndex] = useState(0);
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const options = groups.flatMap((group) => group.options);

  // 검색어나 결과가 바뀌면 첫 결과부터 (부모가 다시 그려지기만 한 때는 그대로)
  const resultKeys = options.map(({ key }) => key).join("\n");
  useEffect(() => setActiveIndex(0), [query, resultKeys]);

  // 바깥을 누르면 결과 목록 닫기
  useEffect(() => {
    const handleClick = (event: PointerEvent) => {
      if (!containerRef.current?.contains(event.target as Node))
        setIsOpen(false);
    };
    document.addEventListener("pointerdown", handleClick);
    return () => document.removeEventListener("pointerdown", handleClick);
  }, []);

  // 키보드로 고른 항목이 보이도록
  useEffect(() => {
    listRef.current
      ?.querySelector<HTMLElement>(`[data-index="${activeIndex}"]`)
      ?.scrollIntoView({ block: "nearest" });
  }, [activeIndex]);

  const select = (option: SearchOption) => {
    option.onSelect();
    onQueryChange("");
    setIsOpen(false);
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Escape") {
      setIsOpen(false);
      return;
    }
    if (!isOpen || options.length === 0) return;
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActiveIndex((i) => (i + 1) % options.length);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActiveIndex((i) => (i - 1 + options.length) % options.length);
    } else if (event.key === "Enter") {
      event.preventDefault();
      // 결과가 막 줄었으면 고른 번호가 아직 옛 목록의 것일 수 있음
      select(options[activeIndex] ?? options[0]);
    }
  };

  const showResults = isOpen && query.trim() !== "";
  const isEmpty =
    options.length === 0 && groups.every((group) => !group.message);
  const optionId = (index: number) => `${id}-${index}`;
  // 묶음마다 첫 결과의 전체 순번
  const starts = groups.map((_, i) =>
    groups.slice(0, i).reduce((sum, group) => sum + group.options.length, 0),
  );

  return (
    <div ref={containerRef} className={cn("relative", className)}>
      <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
      <Input
        type="search"
        role="combobox"
        aria-expanded={showResults}
        aria-controls={`${id}-list`}
        aria-activedescendant={
          showResults && options[activeIndex]
            ? optionId(activeIndex)
            : undefined
        }
        aria-label={label}
        placeholder={placeholder}
        className="pl-9"
        value={query}
        autoFocus={autoFocus}
        onChange={(event) => {
          onQueryChange(event.target.value);
          setIsOpen(true);
        }}
        onFocus={() => setIsOpen(true)}
        onKeyDown={handleKeyDown}
      />

      {showResults && (
        <ul
          ref={listRef}
          id={`${id}-list`}
          role="listbox"
          aria-label={label}
          className="absolute z-50 mt-1 max-h-[60vh] w-full min-w-[min(100vw-2rem,22rem)] overflow-y-auto rounded-md border bg-popover text-popover-foreground shadow-lg"
        >
          {isEmpty && (
            <li className="px-3 py-2 text-sm text-muted-foreground">
              검색 결과가 없습니다.
            </li>
          )}
          {groups.map((group, groupIndex) => (
            <React.Fragment key={group.label ?? groupIndex}>
              {group.label && (group.message || group.options.length > 0) && (
                <li
                  role="presentation"
                  className="px-3 pb-1 pt-3 text-xs font-semibold text-muted-foreground"
                >
                  {group.label}
                </li>
              )}
              {group.message && (
                <li className="px-3 py-2 text-sm text-muted-foreground">
                  {group.message}
                </li>
              )}
              {group.options.map((option, offset) => {
                const i = starts[groupIndex] + offset;
                return (
                  <li
                    key={option.key}
                    id={optionId(i)}
                    data-index={i}
                    role="option"
                    aria-selected={i === activeIndex}
                    className={cn(
                      "cursor-pointer px-3 py-2",
                      i === activeIndex && "bg-muted",
                    )}
                    onPointerEnter={() => setActiveIndex(i)}
                    onPointerDown={(event) => {
                      // 입력창 blur보다 먼저 선택되도록
                      event.preventDefault();
                      select(option);
                    }}
                  >
                    {option.content}
                  </li>
                );
              })}
            </React.Fragment>
          ))}
        </ul>
      )}
    </div>
  );
}

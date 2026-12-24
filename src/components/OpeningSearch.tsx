"use client";

import React, { useMemo, useState } from "react";
import OpeningResult from "./OpeningResult";
import SearchBox from "./SearchBox";
import { useOpeningBook } from "@/hooks/useOpeningBook";
import type { DocRef } from "@/lib/docsIndex";
import {
  buildSearchIndex,
  searchOpenings,
  type SearchResult,
} from "@/lib/search";

interface OpeningSearchProps {
  docs: DocRef[];
  /** 결과를 고르면 호출 */
  onSelect: (result: SearchResult) => void;
  placeholder?: string;
  className?: string;
  autoFocus?: boolean;
}

/**
 * 오프닝 검색창. 한국어(초성 포함)·영문(오타 허용)·ECO 코드·수순("e4 c5 Nf3")으로 찾습니다.
 * 검색은 모두 브라우저에서 합니다.
 */
const OpeningSearch: React.FC<OpeningSearchProps> = ({
  docs,
  onSelect,
  placeholder = "오프닝 검색 (시실리안, ㅅㅅㄹㅇ, Najdorf, B90, e4 c5 Nf3)",
  className,
  autoFocus,
}) => {
  const book = useOpeningBook();
  const index = useMemo(
    () => (book ? buildSearchIndex(book, docs) : null),
    [book, docs],
  );
  const [query, setQuery] = useState("");
  const results = useMemo(
    () => (index && query.trim() ? searchOpenings(index, query, 30) : []),
    [index, query],
  );

  return (
    <SearchBox
      label="오프닝 검색"
      placeholder={placeholder}
      query={query}
      onQueryChange={setQuery}
      groups={[
        {
          message: index ? undefined : "오프닝 데이터를 불러오는 중…",
          options: results.map((result) => ({
            key: result.name,
            content: <OpeningResult result={result} />,
            onSelect: () => onSelect(result),
          })),
        },
      ]}
      className={className}
      autoFocus={autoFocus}
    />
  );
};

export default OpeningSearch;

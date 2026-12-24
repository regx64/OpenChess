"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import OpeningResult from "@/components/OpeningResult";
import SearchBox from "@/components/SearchBox";
import { useOpeningBook } from "@/hooks/useOpeningBook";
import type { DocRef } from "@/lib/docsIndex";
import { searchResultHref } from "@/lib/openingDetail";
import { buildSearchIndex, isOpeningQuery, searchOpenings } from "@/lib/search";
import type { WikiRef } from "@/lib/wikiDoc";
import { buildWikiIndex, searchWiki } from "@/lib/wikiSearch";

/** 백과 첫 화면의 검색창: 백과 문서와 오프닝을 함께 찾아 그 페이지로 이동 */
export default function WikiSearch({
  docs,
  openingDocs,
}: {
  docs: WikiRef[];
  openingDocs: DocRef[];
}) {
  const router = useRouter();
  const book = useOpeningBook();
  const [query, setQuery] = useState("");

  const wikiIndex = useMemo(() => buildWikiIndex(docs), [docs]);
  const openingIndex = useMemo(
    () => (book ? buildSearchIndex(book, openingDocs) : null),
    [book, openingDocs],
  );
  const wikiResults = useMemo(
    () => searchWiki(wikiIndex, query),
    [wikiIndex, query],
  );
  const openingResults = useMemo(
    () =>
      openingIndex && isOpeningQuery(query)
        ? searchOpenings(openingIndex, query, 30)
        : [],
    [openingIndex, query],
  );

  return (
    <SearchBox
      label="백과 검색"
      placeholder="규칙, 용어, 오프닝 검색 (캐슬링, ㅍㅋ, Najdorf, e4 c5)"
      query={query}
      onQueryChange={setQuery}
      groups={[
        {
          label: "백과",
          options: wikiResults.map((doc) => ({
            key: doc.href,
            content: (
              <>
                <div className="flex items-baseline justify-between gap-2">
                  <span className="min-w-0 text-sm font-medium">
                    {doc.title}
                  </span>
                  <span className="shrink-0 text-xs text-muted-foreground">
                    {doc.label}
                  </span>
                </div>
                <div className="truncate text-xs text-muted-foreground">
                  {doc.name}
                </div>
                <div className="truncate text-xs text-muted-foreground">
                  {doc.summary}
                </div>
              </>
            ),
            onSelect: () => router.push(doc.href),
          })),
        },
        {
          label: "오프닝",
          message:
            openingIndex || !isOpeningQuery(query)
              ? undefined
              : "오프닝 데이터를 불러오는 중…",
          options: openingResults.map((result) => ({
            key: result.name,
            content: <OpeningResult result={result} />,
            onSelect: () => router.push(searchResultHref(result)),
          })),
        },
      ]}
    />
  );
}

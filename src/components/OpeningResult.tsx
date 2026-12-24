import { BookOpen } from "lucide-react";
import type { SearchResult } from "@/lib/search";

/** 검색 결과에 보이는 오프닝 한 줄 */
export default function OpeningResult({ result }: { result: SearchResult }) {
  return (
    <>
      <div className="flex items-baseline justify-between gap-2">
        <span className="min-w-0 text-sm font-medium">
          {result.doc && (
            <BookOpen
              className="mr-1 inline size-3.5 text-primary"
              aria-label="해설 문서 있음"
            />
          )}
          {result.ko}
          {result.exact && (
            <span className="ml-1.5 rounded bg-primary/15 px-1 text-[10px] text-primary">
              이 위치
            </span>
          )}
        </span>
        <span className="shrink-0 font-mono text-xs text-muted-foreground">
          {result.eco}
        </span>
      </div>
      <div className="truncate text-xs text-muted-foreground">
        {result.name}
      </div>
      <div className="truncate font-mono text-xs text-muted-foreground">
        {result.pgn}
      </div>
    </>
  );
}

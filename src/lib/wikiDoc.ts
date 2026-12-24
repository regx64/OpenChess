import matter from "gray-matter";

export type WikiCategory = "rules" | "terms" | "players" | "history";

/** 백과 분류 (화면에 보여 주는 순서) */
export const WIKI_CATEGORIES: {
  id: WikiCategory;
  label: string;
  description: string;
}[] = [
  {
    id: "rules",
    label: "규칙",
    description: "기물의 움직임부터 무승부 조건까지",
  },
  { id: "terms", label: "용어", description: "전술·전략·대회 용어 풀이" },
  {
    id: "players",
    label: "선수",
    description: "역대 세계 챔피언의 생애와 기풍",
  },
  {
    id: "history",
    label: "역사·대회",
    description: "체스의 기원과 주요 대회",
  },
];

/** 용어의 갈래 (화면에 보여 주는 순서) */
export const TERM_GROUPS = ["전술", "전략", "폰 구조", "엔드게임", "대회"];

export interface WikiSource {
  title: string;
  url: string;
}

/** 문서 앞부분(frontmatter)에 적는 메타데이터 */
export interface WikiDoc {
  category: WikiCategory;
  slug: string;
  title: string;
  /** 영문 이름 */
  name: string;
  summary: string;
  /** 목록 순서 (없으면 뒤에서 가나다순) */
  order: number | null;
  /** 용어의 갈래 (다른 분류는 없음) */
  group: string | null;
  /** 검색에 쓰는 다른 이름 */
  aliases: string[];
  /** 처음 보여 줄 PGN (없으면 보드 없는 문서) */
  board: string | null;
  /** 관련 문서 ("분류/슬러그") */
  related: string[];
  /** 관련 오프닝 문서 슬러그 */
  openings: string[];
  /** 관련 명국 id */
  games: string[];
  /** 선수의 생몰 연도 */
  years: string | null;
  /** 세계 챔피언 재위 기간 */
  reign: string | null;
  sources: WikiSource[];
}

export function isWikiCategory(value: string): value is WikiCategory {
  return WIKI_CATEGORIES.some(({ id }) => id === value);
}

export const wikiHref = (doc: Pick<WikiDoc, "category" | "slug">): string =>
  `/wiki/${doc.category}/${doc.slug}`;

/** 검색창(브라우저)으로 넘기는 문서 요약 */
export interface WikiRef {
  href: string;
  /** 분류 이름 (예: "규칙") */
  label: string;
  title: string;
  name: string;
  summary: string;
  aliases: string[];
}

export const toWikiRef = (doc: WikiDoc): WikiRef => ({
  href: wikiHref(doc),
  label: WIKI_CATEGORIES.find(({ id }) => id === doc.category)!.label,
  title: doc.title,
  name: doc.name,
  summary: doc.summary,
  aliases: doc.aliases,
});

/** MDX 원문을 메타데이터와 본문으로 나눕니다. 빠진 필수 항목은 wiki:check가 잡아냄 */
export function parseWikiDoc(
  category: WikiCategory,
  slug: string,
  source: string,
): { doc: WikiDoc; content: string } {
  const { data, content } = matter(source);
  return {
    doc: {
      category,
      slug,
      title: data.title ?? "",
      name: data.name ?? "",
      summary: data.summary ?? "",
      order: data.order ?? null,
      group: data.group ?? null,
      aliases: data.aliases ?? [],
      board: data.board ?? null,
      related: data.related ?? [],
      openings: data.openings ?? [],
      games: data.games ?? [],
      years: data.years == null ? null : String(data.years),
      reign: data.reign == null ? null : String(data.reign),
      sources: data.sources ?? [],
    },
    content,
  };
}

export function sortWikiDocs(docs: WikiDoc[]): WikiDoc[] {
  return [...docs].sort(
    (a, b) =>
      (a.order ?? Number.MAX_SAFE_INTEGER) -
        (b.order ?? Number.MAX_SAFE_INTEGER) ||
      a.title.localeCompare(b.title, "ko"),
  );
}

/** 이 오프닝이나 명국을 관련 항목으로 적은 선수 문서 */
export function playersWith(
  docs: WikiDoc[],
  key: "openings" | "games",
  id: string,
): WikiDoc[] {
  return sortWikiDocs(
    docs.filter((doc) => doc.category === "players" && doc[key].includes(id)),
  );
}

/** 갈래별로 묶습니다. 갈래가 없는 문서는 제목 없는 묶음으로 맨 앞에 둠 */
export function groupWikiDocs(
  docs: WikiDoc[],
): { label: string | null; docs: WikiDoc[] }[] {
  return [null, ...TERM_GROUPS]
    .map((label) => ({
      label,
      docs: docs.filter((doc) => doc.group === label),
    }))
    .filter(({ docs }) => docs.length > 0);
}

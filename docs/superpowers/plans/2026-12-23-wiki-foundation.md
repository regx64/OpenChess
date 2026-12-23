# 백과 1단계(기반) 구현 계획

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** `/wiki`에서 캐슬링과 스테일메이트 문서를 읽고 보드로 확인할 수 있게 하고, 이후 문서는 MDX 파일 추가만으로 늘릴 수 있게 한다.

**Architecture:** frontmatter 해석은 순수 모듈(`wikiDoc.ts`)에 두어 페이지, 검사 스크립트, 테스트가 함께 쓴다. 파일 읽기는 서버 전용 `wiki.ts`가 맡는다. MDX 변환은 오프닝 페이지에서 꺼내 공유하고, 보드는 기존 `DocBoardLayout`과 `LineViewer`를 확장한다.

**Tech Stack:** Next.js 16(App Router), React 19, TypeScript, Tailwind CSS 4, next-mdx-remote 6, gray-matter, chess.js, bun test

**Spec:** `docs/superpowers/specs/2026-12-23-wiki-design.md`

## Global Constraints

- 새 의존성을 추가하지 않는다. 패키지 매니저는 bun이다.
- 기존 `/openings/...` 주소와 `searchOpenings`, `OpeningSearch`의 동작을 바꾸지 않는다.
- 없는 분류나 문서는 404. 모든 백과 문서는 빌드할 때 만든다.
- 문서가 없는 분류는 카드와 목록 주소를 모두 숨긴다.
- 슬러그는 영문 소문자와 `-`만 쓴다.
- 용어의 `summary`는 80자 이하. `sources`는 1개 이상, 선수와 역사는 2개 이상.
- 모든 배치에 양쪽 킹을 둔다.
- 본문은 `합니다`체. 출처에서 확인하지 못한 내용은 싣지 않는다.
- `Term`, 통합 검색, 앱 설명 변경은 이번 단계에 넣지 않는다.
- 작업 브랜치는 최신 `main`에서 새로 만든다.

## Review Focus

- 주소의 분류가 `constructor`처럼 객체 기본 속성과 같은 이름 → 오류가 아니라 404 (Task 1)
- `BoardLine`은 있는데 `board`가 없는 문서 → 검사 실패 (Task 4)
- 수 없이 배치만 있는 보드 → `[FEN ...]`이 아니라 이름만 표시 (Task 2)
- 닫힌 보드 시트를 `BoardLine`으로 다시 열기(모바일) → 고른 배치가 열림 (Task 5)
- 백과 문서에서 뒤로 가기와 메뉴 활성 표시 → `/wiki` 아래 모든 주소에서 '백과'가 활성 (Task 6)

## 파일 구성

| 파일                                      | 역할                                            |
| ----------------------------------------- | ----------------------------------------------- |
| `src/lib/wikiDoc.ts`                      | 분류 정의, 타입, frontmatter 해석과 정렬 (순수) |
| `src/lib/wiki.ts`                         | `wiki/` 폴더 읽기 (서버 전용)                   |
| `src/lib/wikiCheck.ts`                    | 문서 하나의 오류 목록 계산 (순수)               |
| `bin/check-wiki.ts`                       | 파일을 읽어 `wikiCheck`를 실행하는 명령         |
| `src/lib/mdx.tsx`                         | 오프닝과 백과가 함께 쓰는 MDX 변환              |
| `src/app/wiki/page.tsx`                   | 첫 화면                                         |
| `src/app/wiki/[category]/page.tsx`        | 분류 목록                                       |
| `src/app/wiki/[category]/[slug]/page.tsx` | 문서                                            |
| `wiki/rules/*.mdx`                        | 문서 2편                                        |

---

### Task 1: 문서 모델과 읽기

**Files:** Create `src/lib/wikiDoc.ts`, `src/lib/wiki.ts` · Test `src/lib/wikiDoc.test.ts`

**Interfaces — Produces:**

```ts
// wikiDoc.ts
export type WikiCategory = "rules" | "terms" | "players" | "history";
export const WIKI_CATEGORIES: {
  id: WikiCategory;
  label: string;
  description: string;
}[];
// 라벨과 순서: 규칙, 용어, 선수, 역사·대회
export interface WikiSource {
  title: string;
  url: string;
}
export interface WikiDoc {
  category: WikiCategory;
  slug: string;
  title: string;
  name: string;
  summary: string;
  order: number | null;
  aliases: string[];
  board: string | null;
  related: string[];
  openings: string[];
  games: string[];
  years: string | null;
  reign: string | null;
  sources: WikiSource[];
}
export function isWikiCategory(value: string): value is WikiCategory;
export function parseWikiDoc(
  category: WikiCategory,
  slug: string,
  source: string,
): { doc: WikiDoc; content: string };
export function sortWikiDocs(docs: WikiDoc[]): WikiDoc[]; // 원본 배열을 바꾸지 않음
export const wikiHref: (doc: Pick<WikiDoc, "category" | "slug">) => string;

// wiki.ts ("server-only")
export async function listWikiDocs(): Promise<WikiDoc[]>; // 분류 순서 → sortWikiDocs
export async function getWikiSource(
  category: WikiCategory,
  slug: string,
): Promise<string>;
```

- [ ] **Step 1: 실패하는 테스트 작성**

```ts
const source = `---
title: 캐슬링
name: Castling
summary: 요약
---
본문`;

test("없는 선택 항목은 빈 값으로 채움", () => {
  const { doc, content } = parseWikiDoc("rules", "castling", source);
  expect(doc).toMatchObject({
    title: "캐슬링",
    order: null,
    board: null,
    aliases: [],
    sources: [],
  });
  expect(content.trim()).toBe("본문");
});
test("분류 이름만 허용", () => {
  expect(isWikiCategory("rules")).toBe(true);
  expect(isWikiCategory("constructor")).toBe(false);
  expect(isWikiCategory("")).toBe(false);
});
test("order가 있는 문서가 먼저, 나머지는 가나다순", () => {
  // order: 나=2, 다=1, 라=null, 가=null
  expect(sortWikiDocs(docs).map((d) => d.title)).toEqual([
    "다",
    "나",
    "가",
    "라",
  ]);
});
test("주소", () =>
  expect(wikiHref({ category: "rules", slug: "castling" })).toBe(
    "/wiki/rules/castling",
  ));
```

- [ ] **Step 2:** `bun test src/lib/wikiDoc.test.ts` → 모듈이 없어 FAIL
- [ ] **Step 3:** `wikiDoc.ts` 구현. `gray-matter`로 읽고 가나다순은 `localeCompare(…, "ko")`를 쓴다. 필수 항목이 비면 빈 문자열로 두고 오류는 Task 4의 검사가 알린다.
- [ ] **Step 4:** `wiki.ts` 구현. `src/lib/openings.ts`처럼 `process.cwd()` 기준으로 읽고, 분류 폴더가 없으면 빈 목록으로 처리한다. `server-only`는 이 파일에만 쓴다. 테스트와 스크립트에서 불러오면 오류가 나기 때문이다.
- [ ] **Step 5:** `bun test src/lib/wikiDoc.test.ts` → PASS, `bun run type-check` → 오류 0
- [ ] **Step 6:** 커밋 `feat: 백과 문서 모델 추가`

### Task 2: 배치에서 시작하는 문서 보드

**Files:** Modify `src/components/openings/DocBoard.tsx`, `src/lib/game/tree.ts` · Test `src/lib/game/tree.test.ts`

**Interfaces — Produces:**

```ts
// tree.ts
export function movetext(pgn: string): string; // [태그]를 뺀 수순, 없으면 ""
// DocBoard.tsx
DocBoardLayout(props: { mainPgn?: string; title: string; children: React.ReactNode })
export function BoardLine(props: { pgn: string; children: React.ReactNode })
```

- [ ] **Step 1: 실패하는 테스트 작성**

```ts
const CASTLE = '[SetUp "1"][FEN "r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1"] 1. O-O';
test("태그를 뺀 수순", () => {
  expect(movetext(CASTLE)).toBe("1. O-O");
  expect(movetext('[SetUp "1"][FEN "7k/5Q2/6K1/8/8/8/8/8 b - - 0 1"]')).toBe(
    "",
  );
  expect(movetext("1. e4 e5")).toBe("1. e4 e5");
  expect(movetext("1. e4 { [%cal Ge2e4] } e5")).toBe(
    "1. e4 { [%cal Ge2e4] } e5",
  ); // 주석 안의 [%...]는 유지
});
```

- [ ] **Step 2:** `bun test src/lib/game/tree.test.ts` → `movetext`가 없어 FAIL
- [ ] **Step 3:** `movetext` 구현. PGN 맨 앞에 이어지는 `[태그 "값"]`만 제거한다.
- [ ] **Step 4:** `DocBoardLayout` 변경. `mainPgn`이 없으면 옆 보드, 시트, '보드' 버튼을 모두 그리지 않고 본문만 `max-w-3xl` 한 단으로 표시한다. 보드 머리글은 `movetext(line.pgn)`을 쓰고 비어 있으면 그 줄을 생략한다.
- [ ] **Step 5:** `BoardLine` 추가. 누르면 `context.show(pgn, 버튼 글자)`를 실행하는 `button`이고, 모양은 테두리가 있는 작은 인라인 버튼이다. 보드가 없으면 `MoveLine`과 같은 방식으로 분석 보드로 이동한다.
- [ ] **Step 6:** 위 테스트 PASS, `bun run test` 전체 PASS, `bun run type-check` 오류 0
- [ ] **Step 7:** 커밋 `feat: 문서 보드에서 특정 배치 지원`

### Task 3: MDX 변환 공유

**Files:** Create `src/lib/mdx.tsx` · Modify `src/app/openings/[...slugs]/page.tsx`

**Interfaces — Produces:** `renderDoc(source: string, components?: MDXComponents): Promise<React.ReactElement>`, `DOC_PROSE_CLASS: string`

- [ ] **Step 1:** 변경 전 결과를 저장한다. `bun run build` 후 `.next/server/app/openings/`에서 해설 문서 41개의 HTML을 찾아 `<article>` 부분만 저장소 밖 임시 폴더에 둔다.
- [ ] **Step 2:** `renderOpeningContent`, `InlineCode`, `table` 처리, 플러그인 설정을 값 변경 없이 `renderDoc`으로 옮긴다. `components`는 기본 구성 뒤에 합친다. 본문을 감싸는 `prose ...` 클래스는 `DOC_PROSE_CLASS`로 옮긴다.
- [ ] **Step 3:** 오프닝 페이지가 두 항목을 쓰게 한다.
- [ ] **Step 4:** 다시 빌드해 41개의 `<article>`을 비교한다. `/_next/static/` 파일 이름의 해시를 뺀 차이가 0이어야 한다.
- [ ] **Step 5:** 커밋 `refactor: MDX 변환을 공용 모듈로 분리`

### Task 4: 문서 검사와 첫 문서 2편

**Files:** Create `src/lib/wikiCheck.ts`, `bin/check-wiki.ts`, `wiki/rules/castling.mdx`, `wiki/rules/stalemate.mdx` · Modify `package.json` · Test `src/lib/wikiCheck.test.ts`

**Interfaces — Consumes:** Task 1의 `WikiDoc`, `parseWikiDoc`

**Produces:**

```ts
export interface WikiCheckContext {
  docs: Set<string>;
  openings: Set<string>;
  games: Set<string>;
} // docs는 "분류/슬러그"
export function checkWikiDoc(
  doc: WikiDoc,
  content: string,
  context: WikiCheckContext,
): string[];
```

- [ ] **Step 1: 실패하는 테스트 작성.** 오류 없는 기본 문서를 만드는 `make(overrides)`를 두고, 아래마다 테스트 하나씩 작성한다.

| 입력                                    | 기대하는 오류에 포함될 글자 |
| --------------------------------------- | --------------------------- |
| 기본 문서                               | 빈 배열                     |
| `title: ""`                             | `title`                     |
| `slug: "Castling_1"`                    | `슬러그`                    |
| 규칙 문서에 `sources: []`               | `출처`                      |
| 역사 문서에 출처 1개                    | `출처`                      |
| 출처 `url: "handbook"`                  | `출처`                      |
| 용어 문서의 요약 81자                   | `80자`                      |
| 선수 문서에 `years: null`               | `years`                     |
| `board`에 킹 없는 FEN                   | `board`                     |
| `board`에 둘 수 없는 수                 | `board`                     |
| 본문 `BoardLine`에 둘 수 없는 수        | `BoardLine`                 |
| 본문에 `BoardLine`이 있고 `board: null` | `board`                     |
| 본문 인라인 코드 `1. e5`                | `1. e5`                     |
| `related: ["rules/none"]`               | `rules/none`                |
| `openings: ["none"]`, `games: ["none"]` | `none` (각각 1개)           |

- [ ] **Step 2:** `bun test src/lib/wikiCheck.test.ts` → FAIL
- [ ] **Step 3:** `checkWikiDoc` 구현. PGN은 chess.js의 `loadPgn`으로 확인한다. `BoardLine`은 `pgn='...'` 형식만 허용하고, 다른 형식이면 오류로 처리한다. `reign`은 챔피언인지 자동으로 알 수 없으므로 검사하지 않고 5단계 글 검토에서 확인한다.
- [ ] **Step 4:** 위 테스트 PASS
- [ ] **Step 5:** `bin/check-wiki.ts`와 `"wiki:check": "bun run bin/check-wiki.ts"` 추가. `bin/check-openings.ts`와 같은 출력 방식이고, 오류마다 `분류/파일: 내용`을 출력한 뒤 종료 코드 1로 끝낸다. 모르는 분류 폴더와 문서 0개도 오류다.
- [ ] **Step 6:** 문서 2편 작성. 근거는 FIDE Laws of Chess의 해당 조항이고, 쓰기 전에 원문을 열어 조항과 주소를 확인한다. 원문을 열 수 없으면 멈추고 알린다.

|                  | 캐슬링                                                           | 스테일메이트                                               |
| ---------------- | ---------------------------------------------------------------- | ---------------------------------------------------------- |
| `name` / `order` | `Castling` / 4                                                   | `Stalemate` / 7                                            |
| `aliases`        | `O-O`, `O-O-O`                                                   | `수 없음 무승부`                                           |
| `board`          | `[SetUp "1"][FEN "r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1"] 1. O-O` | `[SetUp "1"][FEN "7k/8/6K1/8/8/8/5Q2/8 w - - 0 1"] 1. Qf7` |
| 절               | 두는 방법, 할 수 없는 경우, 자주 헷갈리는 점, 기보 표기          | 뜻, 체크메이트와의 차이, 자주 나오는 실수, 실전에서의 의미 |
| 보드             | 킹사이드, 퀸사이드, 지나는 칸이 공격받아 불가능한 배치           | 스테일메이트, 같은 재료의 체크메이트, 폰 엔드게임 예       |
| `related`        | `rules/stalemate`                                                | `rules/castling`                                           |

- [ ] **Step 7:** `bun run wiki:check` → `문서 2개 검사 통과`. 한 문서의 수를 잠시 틀리게 바꿔 종료 코드가 1인지 확인하고 되돌린다.
- [ ] **Step 8:** 커밋 `feat: 백과 문서 검사와 규칙 문서 2편 추가`

### Task 5: 백과 화면

**Files:** Create `src/app/wiki/page.tsx`, `src/app/wiki/[category]/page.tsx`, `src/app/wiki/[category]/[slug]/page.tsx`

**Interfaces — Consumes:** `listWikiDocs`, `getWikiSource`, `WIKI_CATEGORIES`, `isWikiCategory`, `wikiHref`, `renderDoc`, `DOC_PROSE_CLASS`, `DocBoardLayout`, `BoardLine`, 기존 `HubSearch`, `listOpeningDocs`, `serverBook`, `MODEL_GAMES`

- [ ] **Step 1:** 첫 화면 구현. 위에서부터 제목 `백과`, `HubSearch`, 분류 카드(오프닝이 맨 앞, 개수는 실제 값), `처음이라면` 순서다. 처음 읽을 문서의 후보는 `rules/piece-movement`, `rules/check-and-checkmate`, `rules/castling`, `rules/stalemate`이고, 있는 문서만 표시한다.
- [ ] **Step 2:** 분류 목록 구현. `dynamicParams = false`이고, `generateStaticParams`는 문서가 있는 분류만 반환한다. 카드에는 제목, 영문 이름, 요약을 표시한다.
- [ ] **Step 3:** 문서 화면 구현. `dynamicParams = false`이고, 제목 형식은 `캐슬링 (Castling)`이다. 순서는 `백과 › 규칙` 경로, 제목, 요약, 본문, 관련 문서, 관련 오프닝, 관련 명국, 출처다. 빈 항목은 제목까지 숨기고, 출처는 새 탭으로 열며 `rel="noreferrer"`를 붙인다. 화면 모양은 기존 오프닝 문서와 목록을 따른다.
- [ ] **Step 4:** `bun run build` → `/wiki`는 정적, `/wiki/rules`와 문서 2개는 SSG로 표시
- [ ] **Step 5:** `bun run start`로 응답 코드 확인

| 주소                                                                    | 코드 |
| ----------------------------------------------------------------------- | ---- |
| `/wiki`, `/wiki/rules`, `/wiki/rules/castling`, `/wiki/rules/stalemate` | 200  |
| `/wiki/terms`, `/wiki/constructor`, `/wiki/rules/none`                  | 404  |

- [ ] **Step 6:** Playwright로 360, 768, 1280px 확인. 가로 넘침이 없고, `BoardLine`을 누르면 보드 배치가 바뀌고, 360px에서 시트를 닫은 뒤 다른 `BoardLine`을 누르면 그 배치로 다시 열려야 한다. 머리글에 `[FEN`이 보이지 않아야 한다.
- [ ] **Step 7:** 커밋 `feat: 백과 화면 추가`

### Task 6: 메뉴, 사이트맵, 오프라인 연결

**Files:** Modify `src/components/layout/nav.ts`, `src/app/openings/page.tsx`, `src/app/sitemap.ts`, `src/app/progress/page.tsx`, `src/components/progress/ProgressDashboard.tsx` · Test `src/components/layout/nav.test.ts`

- [ ] **Step 1: 실패하는 테스트 작성**

```ts
const active = (path: string) =>
  NAV_ITEMS.filter((item) => item.match(path)).map((item) => item.label);
test("백과 메뉴", () => {
  expect(NAV_ITEMS).toHaveLength(5);
  expect(NAV_ITEMS[1]).toMatchObject({ href: "/wiki", label: "백과" });
  for (const path of [
    "/wiki",
    "/wiki/rules/castling",
    "/openings",
    "/openings/ruy-lopez",
  ])
    expect(active(path)).toEqual(["백과"]);
  expect(active("/")).toEqual(["보드"]);
});
```

- [ ] **Step 2:** `bun test src/components/layout/nav.test.ts` → FAIL. `nav.ts`를 바꾼 뒤 PASS
- [ ] **Step 3:** 오프닝 첫 화면 제목 위에 `← 백과` 링크 추가. 하위 화면의 `← 오프닝` 링크는 그대로 둔다.
- [ ] **Step 4:** 사이트맵에 `/wiki`(1), 문서가 있는 분류(0.7), 문서(0.9) 추가. 괄호 안은 `priority`다.
- [ ] **Step 5:** `ProgressDashboard`에 `wikiUrls: string[]`을 추가하고, `/progress` 페이지가 첫 화면, 분류, 문서 주소를 넘긴다. 이 목록을 `prepareOffline`의 `urls`에 더한다.
- [ ] **Step 6:** 빌드 후 `/sitemap.xml`에 백과 주소 4개가 있는지, 오프라인 준비를 마치고 네트워크를 끊어도 `/wiki/rules/castling`이 열리고 보드가 움직이는지 확인
- [ ] **Step 7:** 커밋 `feat: 메뉴와 오프라인에 백과 연결`

### Task 7: 전체 확인과 PR

- [ ] **Step 1:** `bun run type-check`, `bun run test`, `bun run openings:check`, `bun run wiki:check`, `bun run build` 모두 통과. 기존 테스트 82개는 수정하지 않은 상태여야 한다.
- [ ] **Step 2:** `/openings`, `/openings/ruy-lopez`, `/train/drill`, `/repertoire`를 360px과 1280px에서 열어 콘솔 오류와 화면 변화가 없는지 확인
- [ ] **Step 3:** README의 폴더 구조와 검사 명령에 `wiki/`, `wiki:check` 추가. 앱 소개 문구는 2단계에서 바꾼다.
- [ ] **Step 4:** `bunx prettier --check`를 바꾼 파일에 실행하고 커밋, 초안 PR 생성. Vercel 미리보기에서 백과 문서 2편 확인

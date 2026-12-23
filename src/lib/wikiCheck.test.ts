import { describe, expect, test } from "bun:test";
import { checkTerms, checkWikiDoc } from "./wikiCheck";
import type { WikiDoc } from "./wikiDoc";

const CASTLE = '[SetUp "1"][FEN "r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1"] 1. O-O';
const source = { title: "FIDE", url: "https://handbook.fide.com/" };
const context = {
  docs: new Set(["rules/castling", "terms/fork"]),
  openings: new Set(["ruy-lopez"]),
  games: new Set(["opera-game"]),
};

const check = (overrides: Partial<WikiDoc> = {}, content = "본문") =>
  checkWikiDoc(
    {
      category: "rules",
      slug: "castling",
      title: "캐슬링",
      name: "Castling",
      summary: "요약",
      order: 1,
      aliases: [],
      group: null,
      board: CASTLE,
      related: ["rules/castling"],
      openings: ["ruy-lopez"],
      games: ["opera-game"],
      years: null,
      reign: null,
      sources: [source],
      ...overrides,
    },
    content,
    context,
  );

const expectOne = (errors: string[], text: string) => {
  expect(errors).toHaveLength(1);
  expect(errors[0]).toContain(text);
};

describe("백과 문서 검사", () => {
  test("올바른 문서", () => {
    expect(
      check(
        {},
        `수순 \`1. e4 e5\`\n\n<BoardLine pgn='${CASTLE}'>보기</BoardLine>`,
      ),
    ).toEqual([]);
  });
  test("필수 항목", () => expectOne(check({ title: "" }), "title"));
  test("슬러그 형식", () => expectOne(check({ slug: "Castling_1" }), "슬러그"));
  test("출처 없음", () => expectOne(check({ sources: [] }), "출처"));
  test("역사 문서는 출처 2개", () =>
    expectOne(check({ category: "history" }), "출처"));
  test("출처 주소", () =>
    expectOne(
      check({ sources: [{ title: "FIDE", url: "handbook" }] }),
      "출처",
    ));
  test("용어 요약 길이", () => {
    const term = { category: "terms", group: "전술" } as const;
    expect(check({ ...term, summary: "가".repeat(80) })).toEqual([]);
    expectOne(check({ ...term, summary: "가".repeat(81) }), "80자");
  });
  test("용어의 갈래", () => {
    expectOne(check({ category: "terms" }), "group");
    expectOne(check({ category: "terms", group: "기타" }), "group");
  });
  test("선수의 생몰 연도", () =>
    expectOne(
      check({ category: "players", sources: [source, source] }),
      "years",
    ));
  test("큰따옴표로 쓴 BoardLine", () => {
    expect(check({}, '<BoardLine pgn="1. e4 e5">보기</BoardLine>')).toEqual([]);
    expectOne(
      check({}, '<BoardLine pgn="1. e4 e4">보기</BoardLine>'),
      "BoardLine",
    );
  });
  test("본문의 백과 링크", () => {
    expect(check({}, "[캐슬링](/wiki/rules/castling)")).toEqual([]);
    expectOne(check({}, "[승격](/wiki/rules/promotion)"), "rules/promotion");
  });
  test("킹 없는 배치", () =>
    expectOne(
      check({ board: '[SetUp "1"][FEN "8/8/8/3N4/8/8/8/8 w - - 0 1"]' }),
      "board",
    ));
  test("룩 없는 캐슬링 권리", () =>
    expectOne(
      check({
        board: '[SetUp "1"][FEN "4k3/8/8/8/8/8/8/4K3 w KQ - 0 1"] 1. O-O',
      }),
      "캐슬링",
    ));
  test("둘 차례가 아닌 쪽이 체크인 배치", () =>
    expectOne(
      check({ board: '[SetUp "1"][FEN "4k3/8/8/8/8/8/8/K3R3 w - - 0 1"]' }),
      "체크",
    ));
  test("보드에 둘 수 없는 수", () =>
    expectOne(check({ board: "1. e5" }), "board"));
  test("BoardLine에 둘 수 없는 수", () =>
    expectOne(
      check({}, "<BoardLine pgn='1. e5'>보기</BoardLine>"),
      "BoardLine",
    ));
  test("BoardLine 형식", () =>
    expectOne(
      check({}, '<BoardLine pgn={"1. e4"}>보기</BoardLine>'),
      "BoardLine",
    ));
  test("보드 없는 문서의 BoardLine", () =>
    expectOne(
      check({ board: null }, "<BoardLine pgn='1. e4'>보기</BoardLine>"),
      "board",
    ));
  test("본문의 잘못된 수순", () => expectOne(check({}, "`1. e5`"), "1. e5"));
  test("없는 관련 문서", () =>
    expectOne(check({ related: ["rules/none"] }), "rules/none"));
  test("없는 오프닝", () => expectOne(check({ openings: ["none"] }), "none"));
  test("본문의 용어", () => {
    expect(check({}, '<Term id="fork">포크</Term>')).toEqual([]);
    expectOne(check({}, '<Term id="none">없음</Term>'), "terms/none");
  });
  test("없는 명국", () => expectOne(check({ games: ["none"] }), "none"));
});

describe("Term 검사", () => {
  const terms = (content: string) => checkTerms(content, context.docs);
  test("있는 용어", () =>
    expect(terms('<Term id="fork">포크</Term>를 겁니다.')).toEqual([]));
  test("없는 용어", () =>
    expectOne(terms('<Term id="none">없음</Term>'), "terms/none"));
  test("형식이 다른 Term", () => {
    for (const text of [
      "<Term>포크</Term>",
      "<Term id='fork'>포크</Term>",
      '<Term id="fork" />',
      '<Term id="fork"></Term>',
    ]) {
      expectOne(terms(text), "Term은");
    }
  });
  test("제목과 링크 안의 Term", () => {
    expectOne(terms('## <Term id="fork">포크</Term>'), "제목");
    expectOne(terms('[<Term id="fork">포크</Term> 연습](/train)'), "링크");
  });
});

import { describe, expect, test } from "bun:test";
import { readdirSync, readFileSync } from "fs";
import matter from "gray-matter";
import { buildWikiIndex, searchWiki } from "./wikiSearch";
import { isOpeningQuery } from "./search";
import {
  parseWikiDoc,
  toWikiRef,
  WIKI_CATEGORIES,
  type WikiCategory,
} from "./wikiDoc";

const load = (category: WikiCategory) =>
  readdirSync(`wiki/${category}`).map(
    (file) =>
      parseWikiDoc(
        category,
        file.replace(/\.mdx$/, ""),
        readFileSync(`wiki/${category}/${file}`, "utf8"),
      ).doc,
  );
const index = buildWikiIndex(
  WIKI_CATEGORIES.flatMap(({ id }) => load(id)).map(toWikiRef),
);
const slugs = (query: string) =>
  searchWiki(index, query).map(({ href }) => href.split("/").pop());

describe("백과 검색", () => {
  test("제목: 띄어쓰기 무시, 정확한 제목이 먼저", () => {
    expect(slugs("캐슬링")[0]).toBe("castling");
    expect(slugs("폰구조")[0]).toBe("pawn-structure");
    expect(slugs("핀")[0]).toBe("pin");
    expect(slugs("체크메이트")[0]).toBe("check-and-checkmate");
  });
  test("초성", () => {
    expect(slugs("ㅍㅋ")[0]).toBe("fork");
    expect(slugs("ㅅㅌㅇㅁㅇㅌ")[0]).toBe("stalemate");
    expect(slugs("ㅍ ㄱㅈ")[0]).toBe("pawn-structure");
  });
  test("영문: 대소문자·하이픈 무시, 오타 허용", () => {
    expect(slugs("FORK")[0]).toBe("fork");
    expect(slugs("en-passant")[0]).toBe("en-passant");
    expect(slugs("zugzwnag")[0]).toBe("zugzwang");
    expect(slugs("isolated paw")[0]).toBe("isolated-pawn");
  });
  test("별칭", () => {
    expect(slugs("츠비셴추크")[0]).toBe("intermezzo");
    expect(slugs("IQP")[0]).toBe("isolated-pawn");
    expect(slugs("e.p.")[0]).toBe("en-passant");
    expect(slugs("50수")[0]).toBe("draws");
  });
  test("선수와 역사 문서", () => {
    expect(slugs("탈")[0]).toBe("tal");
    expect(slugs("카스파로프")[0]).toBe("kasparov");
    expect(slugs("ㅋㅅㅍㄹㅍ")[0]).toBe("kasparov");
    expect(slugs("magnus")[0]).toBe("carlsen");
    expect(slugs("올림피아드")[0]).toBe("chess-olympiad");
    expect(slugs("딥블루")[0]).toBe("computers-and-chess");
  });
  test("수순·ECO 코드는 별칭이 정확히 같은 문서만", () => {
    expect(slugs("O-O")).toEqual(["castling"]);
    expect(slugs("0-0-0")).toEqual(["castling"]);
    expect(slugs("e4 c5 Nf3")).toEqual([]);
    expect(slugs("1. e4")).toEqual([]);
    expect(slugs("B90")).toEqual([]);
    expect(slugs("e")).toEqual([]);
  });
  test("빈 입력과 없는 말", () => {
    expect(slugs("  ")).toEqual([]);
    expect(slugs("zzqqxx")).toEqual([]);
    expect(slugs("없는말")).toEqual([]);
  });
  test("오프닝 이름을 찾을 때 관계없는 백과 문서가 끼지 않음", () => {
    for (const file of readdirSync("openings")) {
      if (!file.endsWith(".mdx")) continue;
      const { data } = matter(readFileSync(`openings/${file}`, "utf8"));
      expect([data.title, slugs(data.title)]).toEqual([data.title, []]);
      expect([data.name, slugs(data.name)]).toEqual([data.name, []]);
    }
  });
});

test("오프닝을 찾는 입력인지", () => {
  expect(isOpeningQuery("1. d4 Nf6")).toBe(true);
  expect(isOpeningQuery("B90")).toBe(true);
  expect(isOpeningQuery("fork")).toBe(true);
  expect(isOpeningQuery("O-O")).toBe(false);
});

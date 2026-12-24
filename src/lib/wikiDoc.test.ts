import { describe, expect, test } from "bun:test";
import {
  isWikiCategory,
  parseWikiDoc,
  playersWith,
  groupWikiDocs,
  sortWikiDocs,
  wikiHref,
} from "./wikiDoc";

const source = (title: string, extra = "") => `---
title: ${title}
name: Castling
summary: 요약
${extra}
---
본문`;
const make = (title: string, extra = "") =>
  parseWikiDoc("rules", "castling", source(title, extra)).doc;

describe("백과 문서", () => {
  test("없는 선택 항목은 빈 값으로 채움", () => {
    const { doc, content } = parseWikiDoc(
      "rules",
      "castling",
      source("캐슬링"),
    );
    expect(doc).toMatchObject({
      category: "rules",
      slug: "castling",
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
    const docs = [
      make("라"),
      make("나", "order: 2"),
      make("가"),
      make("다", "order: 1"),
    ];
    expect(sortWikiDocs(docs).map((doc) => doc.title)).toEqual([
      "다",
      "나",
      "가",
      "라",
    ]);
    expect(docs[0].title).toBe("라");
  });
  test("갈래별로 묶고 빈 갈래는 빼기", () => {
    const docs = [
      make("비숍 쌍", "group: 전략"),
      make("포크", "group: 전술"),
      make("핀", "group: 전술"),
    ];
    expect(
      groupWikiDocs(docs).map(({ label, docs }) => [
        label,
        docs.map((doc) => doc.title),
      ]),
    ).toEqual([
      ["전술", ["포크", "핀"]],
      ["전략", ["비숍 쌍"]],
    ]);
  });
  test("갈래가 없는 분류는 제목 없는 한 묶음", () => {
    const docs = [make("캐슬링")];
    expect(groupWikiDocs(docs)).toEqual([{ label: null, docs }]);
  });
  test("주소", () => {
    expect(wikiHref({ category: "rules", slug: "castling" })).toBe(
      "/wiki/rules/castling",
    );
  });
  test("오프닝·명국을 관련 항목으로 적은 선수를 순서대로 찾음", () => {
    const player = (slug: string, order: number, extra: string) =>
      parseWikiDoc("players", slug, source(slug, `order: ${order}\n${extra}`))
        .doc;
    const docs = [
      player("fischer", 11, "openings: [ruy-lopez]\ngames: [game-a]"),
      player("steinitz", 1, "openings: [ruy-lopez]"),
      make("규칙", "openings: [ruy-lopez]"),
    ];
    const slugs = (key: "openings" | "games", id: string) =>
      playersWith(docs, key, id).map(({ slug }) => slug);
    expect(slugs("openings", "ruy-lopez")).toEqual(["steinitz", "fischer"]);
    expect(slugs("games", "game-a")).toEqual(["fischer"]);
    expect(slugs("games", "none")).toEqual([]);
  });
});

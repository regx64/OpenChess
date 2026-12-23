import { describe, expect, test } from "bun:test";
import {
  isWikiCategory,
  parseWikiDoc,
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
  test("주소", () => {
    expect(wikiHref({ category: "rules", slug: "castling" })).toBe(
      "/wiki/rules/castling",
    );
  });
});

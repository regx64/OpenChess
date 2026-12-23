import { describe, expect, test } from "bun:test";
import { NAV_ITEMS } from "./nav";

const active = (path: string) =>
  NAV_ITEMS.filter((item) => item.match(path)).map((item) => item.label);

describe("메뉴", () => {
  test("오프닝은 백과 메뉴에 속함", () => {
    expect(NAV_ITEMS).toHaveLength(5);
    expect(NAV_ITEMS[1]).toMatchObject({ href: "/wiki", label: "백과" });
    for (const path of [
      "/wiki",
      "/wiki/rules/castling",
      "/openings",
      "/openings/ruy-lopez",
    ]) {
      expect(active(path)).toEqual(["백과"]);
    }
    expect(active("/")).toEqual(["보드"]);
  });
});

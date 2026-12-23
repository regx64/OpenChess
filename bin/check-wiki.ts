/**
 * wiki/<분류>/*.mdx 문서를 검사합니다 (필수 항목, 출처, 배치와 수순, 링크).
 *
 * 사용법: bun run wiki:check
 */
import { readdir, readFile } from "fs/promises";
import { MODEL_GAMES } from "../src/data/games";
import { checkWikiDoc } from "../src/lib/wikiCheck";
import { isWikiCategory, parseWikiDoc } from "../src/lib/wikiDoc";

const slugsIn = async (dir: string) =>
  (await readdir(dir))
    .filter((file) => file.endsWith(".mdx"))
    .map((file) => file.replace(/\.mdx$/, ""));

async function check() {
  const errors: string[] = [];
  const docs: ReturnType<typeof parseWikiDoc>[] = [];

  for (const category of await readdir("wiki")) {
    if (!isWikiCategory(category)) {
      errors.push(`wiki/${category}: 모르는 분류`);
      continue;
    }
    for (const slug of await slugsIn(`wiki/${category}`)) {
      const source = await readFile(`wiki/${category}/${slug}.mdx`, "utf8");
      docs.push(parseWikiDoc(category, slug, source));
    }
  }
  if (!docs.length) errors.push("wiki: 문서가 없음");

  const context = {
    docs: new Set(docs.map(({ doc }) => `${doc.category}/${doc.slug}`)),
    openings: new Set(await slugsIn("openings")),
    games: new Set(MODEL_GAMES.map((game) => game.id)),
  };
  for (const { doc, content } of docs) {
    for (const error of checkWikiDoc(doc, content, context)) {
      errors.push(`${doc.category}/${doc.slug}.mdx: ${error}`);
    }
  }

  if (errors.length) {
    console.error(errors.join("\n"));
    process.exit(1);
  }
  console.log(`문서 ${docs.length}개 검사 통과`);
}

check();

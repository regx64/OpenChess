import "server-only";
import { readdir, readFile } from "fs/promises";
import path from "path";
import {
  parseWikiDoc,
  sortWikiDocs,
  WIKI_CATEGORIES,
  type WikiCategory,
  type WikiDoc,
} from "@/lib/wikiDoc";

/** 백과 문서(MDX)가 들어있는 폴더. wiki/<분류>/<슬러그>.mdx → /wiki/<분류>/<슬러그> */
const WIKI_DIR = path.join(process.cwd(), "wiki");

async function listSlugs(category: WikiCategory): Promise<string[]> {
  try {
    const files = await readdir(path.join(WIKI_DIR, category));
    return files
      .filter((file) => file.endsWith(".mdx"))
      .map((file) => file.replace(/\.mdx$/, ""));
  } catch (error) {
    // 아직 문서가 없는 분류
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return [];
    throw error;
  }
}

/** 문서의 MDX 원문(frontmatter 포함)을 읽습니다 */
export async function getWikiSource(
  category: WikiCategory,
  slug: string,
): Promise<string> {
  return readFile(path.join(WIKI_DIR, category, `${slug}.mdx`), "utf8");
}

/** 모든 문서의 메타데이터 (분류 순서대로, 분류 안에서는 목록 순서대로) */
export async function listWikiDocs(): Promise<WikiDoc[]> {
  const groups = await Promise.all(
    WIKI_CATEGORIES.map(async ({ id }) => {
      const slugs = await listSlugs(id);
      const docs = await Promise.all(
        slugs.map(
          async (slug) =>
            parseWikiDoc(id, slug, await getWikiSource(id, slug)).doc,
        ),
      );
      return sortWikiDocs(docs);
    }),
  );
  return groups.flat();
}

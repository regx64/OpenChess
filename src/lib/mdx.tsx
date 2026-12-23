import { compileMDX, type MDXRemoteProps } from "next-mdx-remote/rsc";
import remarkToc from "remark-toc";
import remarkGfm from "remark-gfm";
import remarkBreaks from "remark-breaks";
import rehypeSlug from "rehype-slug";
import rehypeAutolinkHeadings from "rehype-autolink-headings";
import ChessDiagram from "@/components/openings/ChessDiagram";
import { MoveLine } from "@/components/openings/DocBoard";
import TermLink from "@/components/wiki/TermLink";
import { listWikiDocs } from "@/lib/wiki";
import { wikiHref } from "@/lib/wikiDoc";

/** 문서 본문을 감싸는 글 스타일 */
export const DOC_PROSE_CLASS =
  "prose prose-slate max-w-none dark:prose-invert prose-code:break-words prose-code:rounded prose-code:bg-muted prose-code:px-1 prose-code:py-0.5 prose-code:font-normal prose-code:before:content-none prose-code:after:content-none";

/** 본문의 인라인 코드 중 `1. e4 ...` 형태의 수순은 누르면 문서 보드에서 재생 */
function InlineCode({ children }: { children?: React.ReactNode }) {
  if (typeof children === "string" && children.startsWith("1. ")) {
    return <MoveLine>{children}</MoveLine>;
  }
  return <code>{children}</code>;
}

/** MDX 문서를 화면 요소로 바꿉니다 (오프닝 해설과 백과가 함께 씀) */
export async function renderDoc(
  source: string,
  components: MDXRemoteProps["components"] = {},
) {
  const terms = new Map(
    (await listWikiDocs())
      .filter(({ category }) => category === "terms")
      .map((doc) => [doc.slug, doc]),
  );
  /** 본문의 용어. 없는 용어는 openings:check와 wiki:check가 잡아냄 */
  const Term = ({
    id,
    children,
  }: {
    id: string;
    children: React.ReactNode;
  }) => {
    const term = terms.get(id);
    return term ? (
      <TermLink href={wikiHref(term)} summary={term.summary}>
        {children}
      </TermLink>
    ) : (
      children
    );
  };

  const { content } = await compileMDX({
    source,
    components: {
      ChessDiagram,
      Term,
      code: InlineCode,
      // 모바일에서 넓은 표는 가로로 스크롤
      table: (props: React.ComponentProps<"table">) => (
        <div className="overflow-x-auto">
          <table {...props} />
        </div>
      ),
      ...components,
    },
    options: {
      parseFrontmatter: true,
      mdxOptions: {
        remarkPlugins: [remarkToc, remarkGfm, remarkBreaks],
        rehypePlugins: [
          rehypeSlug,
          [
            rehypeAutolinkHeadings,
            {
              properties: {
                className: ["anchor"],
              },
            },
          ],
        ],
      },
    },
  });

  return content;
}

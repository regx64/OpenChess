import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { MODEL_GAMES } from "@/data/games";
import { BoardLine, DocBoardLayout } from "@/components/openings/DocBoard";
import { DOC_PROSE_CLASS, renderDoc } from "@/lib/mdx";
import { listOpeningDocs } from "@/lib/openings";
import { getWikiSource, listWikiDocs } from "@/lib/wiki";
import { WIKI_CATEGORIES, wikiHref } from "@/lib/wikiDoc";

type Props = { params: Promise<{ category: string; slug: string }> };

export const dynamicParams = false;

export async function generateStaticParams() {
  const docs = await listWikiDocs();
  return docs.map(({ category, slug }) => ({ category, slug }));
}

const findDoc = async (params: Props["params"]) => {
  const { category, slug } = await params;
  return (await listWikiDocs()).find(
    (doc) => doc.category === category && doc.slug === slug,
  );
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const doc = await findDoc(params);
  return doc
    ? { title: `${doc.title} (${doc.name})`, description: doc.summary }
    : {};
}

/** 백과 문서 */
export default async function WikiDocPage({ params }: Props) {
  const doc = await findDoc(params);
  if (!doc) notFound();

  const [content, docs, openings] = await Promise.all([
    getWikiSource(doc.category, doc.slug).then((source) =>
      renderDoc(source, { BoardLine }),
    ),
    listWikiDocs(),
    listOpeningDocs(),
  ]);
  const category = WIKI_CATEGORIES.find(({ id }) => id === doc.category)!;

  // 문서에 적은 순서대로, 없는 대상은 wiki:check가 잡아냄
  const links = [
    {
      title: "관련 문서",
      items: doc.related.flatMap((key) => {
        const found = docs.find((d) => `${d.category}/${d.slug}` === key);
        return found ? [{ href: wikiHref(found), label: found.title }] : [];
      }),
    },
    {
      title: "관련 오프닝",
      items: doc.openings.flatMap((slug) => {
        const found = openings.find((opening) => opening.slug === slug);
        return found ? [{ href: `/openings/${slug}`, label: found.title }] : [];
      }),
    },
    {
      title: "관련 명국",
      items: doc.games.flatMap((id) => {
        const found = MODEL_GAMES.find((game) => game.id === id);
        return found
          ? [{ href: `/train/games/${id}`, label: found.title }]
          : [];
      }),
    },
  ].filter(({ items }) => items.length > 0);

  return (
    <DocBoardLayout mainPgn={doc.board ?? undefined} title={doc.title}>
      <article className="py-6 sm:py-8">
        <nav
          aria-label="현재 위치"
          className="flex items-center gap-1.5 text-sm text-muted-foreground"
        >
          <Link href="/wiki" className="hover:underline">
            백과
          </Link>
          <span aria-hidden>›</span>
          <Link href={`/wiki/${category.id}`} className="hover:underline">
            {category.label}
          </Link>
        </nav>

        <header className="mb-8 mt-4 border-b pb-6">
          <p className="text-sm text-muted-foreground">{doc.name}</p>
          <h1 className="mt-2 text-3xl font-bold sm:text-4xl">{doc.title}</h1>
          <p className="mt-3 text-muted-foreground">{doc.summary}</p>
        </header>

        <div className={DOC_PROSE_CLASS}>{content}</div>

        <footer className="mt-12 space-y-6 border-t pt-8">
          {links.map(({ title, items }) => (
            <section key={title}>
              <h2 className="font-semibold">{title}</h2>
              <ul className="mt-2 flex flex-wrap gap-2 text-sm">
                {items.map(({ href, label }) => (
                  <li key={href}>
                    <Link
                      href={href}
                      className="inline-block rounded-md border px-2.5 py-1 hover:bg-muted"
                    >
                      {label}
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ))}
          <section>
            <h2 className="font-semibold">출처</h2>
            <ul className="mt-2 space-y-1 text-sm text-muted-foreground">
              {doc.sources.map(({ title, url }) => (
                <li key={url}>
                  <a
                    href={url}
                    target="_blank"
                    rel="noreferrer"
                    className="underline hover:text-foreground"
                  >
                    {title}
                  </a>
                </li>
              ))}
            </ul>
          </section>
        </footer>
      </article>
    </DocBoardLayout>
  );
}

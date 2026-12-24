import type { Metadata } from "next";
import Link from "next/link";
import WikiSearch from "@/components/wiki/WikiSearch";
import { listOpeningDocs } from "@/lib/openings";
import { serverBook } from "@/lib/serverBook";
import { listWikiDocs } from "@/lib/wiki";
import { toWikiRef, WIKI_CATEGORIES, wikiHref } from "@/lib/wikiDoc";

export const metadata: Metadata = {
  title: "백과",
  description:
    "체스 규칙과 용어, 선수와 역사, 오프닝을 한국어로 찾아보는 체스 백과",
};

/** 처음 읽을 문서 (아직 없는 문서는 건너뜀) */
const STARTERS = [
  "rules/piece-movement",
  "rules/check-and-checkmate",
  "rules/castling",
  "rules/stalemate",
];

/**
 * 백과 첫 화면: 검색, 분류, 처음 읽을 문서
 */
export default async function WikiPage() {
  const [docs, openingDocs] = await Promise.all([
    listWikiDocs(),
    listOpeningDocs(),
  ]);

  const cards = [
    {
      href: "/openings",
      label: "오프닝",
      count: serverBook.catalog().length,
      description: "모든 오프닝 검색, 계보, ECO 분류와 한국어 해설",
    },
    ...WIKI_CATEGORIES.map(({ id, label, description }) => ({
      href: `/wiki/${id}`,
      label,
      count: docs.filter((doc) => doc.category === id).length,
      description,
    })).filter(({ count }) => count > 0),
  ];
  const starters = STARTERS.flatMap(
    (key) => docs.find((doc) => `${doc.category}/${doc.slug}` === key) ?? [],
  );

  return (
    <div className="mx-auto max-w-4xl px-4 py-6 sm:py-8">
      <h1 className="text-3xl font-bold sm:text-4xl">백과</h1>
      <p className="mt-2 text-muted-foreground">
        체스에 관해 궁금한 것을 찾아보고, 보드에서 바로 확인하세요.
      </p>

      <div className="mt-6">
        <WikiSearch docs={docs.map(toWikiRef)} openingDocs={openingDocs} />
      </div>

      <div className="mt-6 grid gap-3 sm:grid-cols-2">
        {cards.map(({ href, label, count, description }) => (
          <Link
            key={href}
            href={href}
            className="rounded-lg border p-4 hover:bg-muted"
          >
            <span className="flex items-baseline justify-between gap-2">
              <span className="font-semibold">{label}</span>
              <span className="text-sm text-muted-foreground">
                {count.toLocaleString()}개
              </span>
            </span>
            <span className="mt-1 block text-sm text-muted-foreground">
              {description}
            </span>
          </Link>
        ))}
      </div>

      {starters.length > 0 && (
        <section className="mt-12">
          <h2 className="text-2xl font-bold">처음이라면</h2>
          <ol className="mt-4 grid gap-3 sm:grid-cols-2">
            {starters.map((doc) => (
              <li key={doc.slug}>
                <Link
                  href={wikiHref(doc)}
                  className="block h-full rounded-lg border p-4 hover:bg-muted"
                >
                  <span className="font-semibold">{doc.title}</span>
                  <span className="mt-1 block text-sm text-muted-foreground">
                    {doc.summary}
                  </span>
                </Link>
              </li>
            ))}
          </ol>
        </section>
      )}
    </div>
  );
}

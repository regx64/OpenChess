import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { listWikiDocs } from "@/lib/wiki";
import { groupWikiDocs, WIKI_CATEGORIES, wikiHref } from "@/lib/wikiDoc";

type Props = { params: Promise<{ category: string }> };

// 문서가 있는 분류만 만들고 나머지는 404
export const dynamicParams = false;

export async function generateStaticParams() {
  const docs = await listWikiDocs();
  return [...new Set(docs.map((doc) => doc.category))].map((category) => ({
    category,
  }));
}

const findCategory = async (params: Props["params"]) => {
  const { category } = await params;
  return WIKI_CATEGORIES.find(({ id }) => id === category);
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const category = await findCategory(params);
  return category
    ? { title: `체스 ${category.label}`, description: category.description }
    : {};
}

/** 분류별 문서 목록 */
export default async function WikiCategoryPage({ params }: Props) {
  const category = await findCategory(params);
  if (!category) notFound();
  const docs = (await listWikiDocs()).filter(
    (doc) => doc.category === category.id,
  );

  return (
    <div className="mx-auto max-w-4xl px-4 py-6 sm:py-8">
      <Link
        href="/wiki"
        className="text-sm text-muted-foreground hover:underline"
      >
        ← 백과
      </Link>
      <h1 className="mt-4 text-3xl font-bold sm:text-4xl">{category.label}</h1>
      <p className="mt-2 text-muted-foreground">{category.description}</p>

      {groupWikiDocs(docs).map(({ label, docs }) => (
        <section key={label} className={label ? "mt-10" : "mt-6"}>
          {label && <h2 className="mb-3 text-2xl font-bold">{label}</h2>}
          <ul className="grid gap-3 sm:grid-cols-2">
            {docs.map((doc) => (
              <li key={doc.slug}>
                <Link
                  href={wikiHref(doc)}
                  className="block h-full rounded-lg border p-4 hover:bg-muted"
                >
                  <span className="font-semibold">{doc.title}</span>
                  <span className="block text-sm text-muted-foreground">
                    {doc.name}
                    {doc.reign && ` · ${doc.reign}`}
                  </span>
                  <span className="mt-2 block text-sm text-muted-foreground">
                    {doc.summary}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

import Link from "next/link";

/** 문서 끝에 붙이는 관련 항목 링크. 항목이 없으면 아무것도 보여 주지 않음 */
export default function DocLinks({
  title,
  items,
}: {
  title: string;
  items: { href: string; label: string }[];
}) {
  if (items.length === 0) return null;
  return (
    <section>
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
  );
}

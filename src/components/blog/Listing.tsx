import Link from "next/link";
import { BlogCard } from "@/components/BlogCard";
import { Container, LinkButton } from "@/components/ui";
import type { ArticleCard } from "@/lib/articles";
import type { WpTerm } from "@/lib/wordpress/types";
import { decodeEntities } from "@/lib/wordpress/html";

export function CategoryNav({ categories, active }: { categories: WpTerm[]; active?: string }) {
  const items = categories.filter((c) => c.slug !== "uncategorized" && (c.count ?? 0) > 0);
  if (!items.length) return null;
  const chip = (on: boolean) =>
    `inline-block rounded-full px-4 py-2 text-sm font-semibold ring-1 transition ${on ? "bg-navy text-white ring-navy" : "bg-white text-navy ring-slate-200 hover:-translate-y-0.5 hover:bg-navy hover:text-white"}`;
  return (
    <nav aria-label="Blog categories" className="mb-10">
      <ul className="flex flex-wrap justify-center gap-2.5">
        <li><Link href="/blog" className={chip(!active)} aria-current={active ? undefined : "page"}>All articles</Link></li>
        {items.map((c) => (
          <li key={c.id}>
            <Link href={`/blog/category/${c.slug}`} className={chip(active === c.slug)} aria-current={active === c.slug ? "page" : undefined}>
              {decodeEntities(c.name)}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

export function ArticleGrid({ posts }: { posts: ArticleCard[] }) {
  return (
    <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
      {posts.map((p, i) => (
        // The first row is visible straight away, so its pictures load immediately.
        <li key={p.slug} className={i < 3 ? "" : "reveal"}><BlogCard post={p} detailed eager={i < 3} /></li>
      ))}
    </ul>
  );
}

export function EmptyState({ title = "New articles are on the way", text = "We haven’t published anything here yet. Please check back soon." }: { title?: string; text?: string }) {
  return (
    <div className="mx-auto max-w-xl rounded-3xl bg-white p-10 text-center shadow-[var(--shadow-card)] ring-1 ring-slate-100">
      <h2 className="font-serif text-2xl text-navy">{title}</h2>
      <p className="mt-3 mb-7 text-slate-600">{text}</p>
      <LinkButton href="/blog">Back to the Blog</LinkButton>
    </div>
  );
}

/** `base` is the first page's path; later pages live at `${base}/page/n`. */
export function Pagination({ base, page, totalPages }: { base: string; page: number; totalPages: number }) {
  if (totalPages <= 1) return null;
  const href = (n: number) => (n === 1 ? base : `${base}/page/${n}`);
  const shown = [...new Set([1, page - 1, page, page + 1, totalPages])].filter((n) => n >= 1 && n <= totalPages).sort((a, b) => a - b);
  const box = "grid h-11 min-w-11 place-items-center rounded-xl px-3 text-sm font-semibold ring-1 transition";
  const idle = "bg-white text-navy ring-slate-200 hover:bg-navy hover:text-white";
  return (
    <nav aria-label="Pagination" className="mt-12">
      <ul className="flex flex-wrap items-center justify-center gap-2">
        {page > 1 && (
          <li><Link href={href(page - 1)} rel="prev" className={`${box} ${idle}`}>&larr; Newer</Link></li>
        )}
        {shown.map((n, i) => (
          <li key={n} className="flex items-center gap-2">
            {i > 0 && n - shown[i - 1] > 1 && <span aria-hidden className="text-slate-400">&hellip;</span>}
            <Link href={href(n)} aria-current={n === page ? "page" : undefined} aria-label={`Page ${n}`} className={`${box} ${n === page ? "bg-amber text-navy ring-amber" : idle}`}>
              {n}
            </Link>
          </li>
        ))}
        {page < totalPages && (
          <li><Link href={href(page + 1)} rel="next" className={`${box} ${idle}`}>Older &rarr;</Link></li>
        )}
      </ul>
    </nav>
  );
}

export function ListingSection({ children }: { children: React.ReactNode }) {
  return (
    <section className="bg-paper py-14 sm:py-20">
      <Container>{children}</Container>
    </section>
  );
}

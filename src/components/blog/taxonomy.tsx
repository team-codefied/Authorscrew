import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import { PageHero } from "@/components/Decor";
import { PAGE_SIZE, toCard } from "@/lib/articles";
import { fetchCategories, fetchCategoryBySlug, fetchPostsByCategory, fetchPostsByTag, fetchTagBySlug, fetchTags } from "@/lib/wordpress/api";
import { duringBuild, WpError } from "@/lib/wordpress/client";
import { decodeEntities, toText, truncate } from "@/lib/wordpress/html";
import { breadcrumbLd, JsonLd } from "./JsonLd";
import { ArticleGrid, CategoryNav, EmptyState, ListingSection, Pagination } from "./Listing";

export type Kind = "category" | "tag";

const api = {
  category: { one: fetchCategoryBySlug, all: fetchCategories, posts: fetchPostsByCategory, label: "Category" },
  tag: { one: fetchTagBySlug, all: fetchTags, posts: fetchPostsByTag, label: "Tag" },
};

/** Parses the /page/[n] segment; page 1 has its own clean URL. */
export function pageNumber(value: string, base: string): number {
  if (!/^[1-9]\d{0,4}$/.test(value)) notFound();
  if (value === "1") permanentRedirect(base);
  return Number(value);
}

export async function termParams(kind: Kind) {
  const terms = await api[kind].all().catch(() => []);
  return terms.map((t) => ({ slug: t.slug }));
}

async function loadTerm(kind: Kind, slug: string) {
  return duringBuild(() => api[kind].one(slug), null);
}

export async function termMetadata(kind: Kind, slug: string, page = 1): Promise<Metadata> {
  const term = await loadTerm(kind, slug);
  if (!term) return { title: "Not found", robots: { index: false } };
  const name = decodeEntities(term.name);
  const path = `/blog/${kind}/${term.slug}${page > 1 ? `/page/${page}` : ""}`;
  const title = `${name} Articles${page > 1 ? ` - Page ${page}` : ""}`;
  const description = truncate(toText(term.description ?? "") || `Articles about ${name} from Authors Crew: writing, publishing and book marketing advice for authors.`, 160);
  return {
    title,
    description,
    alternates: { canonical: path },
    // Archives with nothing in them should not be indexed.
    robots: term.count ? undefined : { index: false, follow: true },
    openGraph: { type: "website", title, description, url: path, images: ["/images/services/blog-banner.webp"] },
    twitter: { card: "summary_large_image", title, description, images: ["/images/services/blog-banner.webp"] },
  };
}

export async function TermView({ kind, slug, page = 1 }: { kind: Kind; slug: string; page?: number }) {
  const term = await loadTerm(kind, slug);
  if (!term) notFound();
  const name = decodeEntities(term.name);
  const base = `/blog/${kind}/${term.slug}`;

  const [result, categories] = await Promise.all([
    duringBuild(
      () => api[kind].posts(term.id, page, PAGE_SIZE),
      { items: [], total: 0, totalPages: 0 },
    ).catch((error) => {
      // WordPress answers 400 for a page number past the end.
      if (error instanceof WpError && error.status === 400) notFound();
      throw error;
    }),
    fetchCategories().catch(() => []),
  ]);
  if (page > 1 && !result.items.length) notFound();

  return (
    <>
      <JsonLd data={breadcrumbLd([{ name: "Home", path: "/" }, { name: "Blog", path: "/blog" }, { name, path: base }])} />
      <PageHero
        title={kind === "tag" ? `#${name}` : name}
        crumbs={[{ label: "Home", href: "/" }, { label: "Blog", href: "/blog" }, { label: name }]}
        eyebrow={api[kind].label}
        intro={toText(term.description ?? "") || undefined}
      >
        {page > 1 && <p className="mt-4 text-sm font-semibold text-amber">Page {page}</p>}
      </PageHero>
      <ListingSection>
        <CategoryNav categories={categories} active={kind === "category" ? term.slug : "none"} />
        {result.items.length ? (
          <>
            <h2 className="sr-only">Articles in {name}</h2>
            <ArticleGrid posts={result.items.map(toCard)} />
            <Pagination base={base} page={page} totalPages={result.totalPages} />
          </>
        ) : (
          <EmptyState title="No articles here yet" text="There are no published articles in this section at the moment." />
        )}
      </ListingSection>
    </>
  );
}

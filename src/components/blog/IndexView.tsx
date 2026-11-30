import { notFound } from "next/navigation";
import { PageHero } from "@/components/Decor";
import { getListing } from "@/lib/articles";
import { fetchCategories } from "@/lib/wordpress/api";
import { absoluteUrl, breadcrumbLd, JsonLd } from "./JsonLd";
import { ArticleGrid, CategoryNav, EmptyState, FeaturedArticle, ListingSection, Pagination } from "./Listing";

/** The /blog listing, shared by page 1 and the numbered pages. */
export async function IndexView({ page }: { page: number }) {
  const [{ featured, articles, totalPages }, categories] = await Promise.all([
    getListing(page),
    // The category filter is optional: the articles still show if it cannot be loaded.
    fetchCategories().catch(() => []),
  ]);
  if (page > totalPages) notFound();
  const shown = featured ? [featured, ...articles] : articles;

  return (
    <>
      <JsonLd data={breadcrumbLd([{ name: "Home", path: "/" }, { name: "Blog", path: "/blog" }])} />
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "Blog",
          name: "Authors Crew Blog",
          url: absoluteUrl("/blog"),
          blogPost: shown.map((p) => ({ "@type": "BlogPosting", headline: p.title, url: absoluteUrl(`/blog/${p.slug}`), datePublished: p.date || undefined })),
        }}
      />
      <PageHero
        title="Blog"
        crumbs={[{ label: "Home", href: "/" }, { label: "Blog" }]}
        eyebrow="Author insights"
        intro="Writing tips, publishing guidance and marketing strategies for every stage of your author journey."
      >
        {page > 1 && <p className="mt-4 text-sm font-semibold text-amber">Page {page} of {totalPages}</p>}
      </PageHero>

      <ListingSection>
        <CategoryNav categories={categories} />
        {shown.length === 0 ? (
          <EmptyState />
        ) : (
          <>
            {featured && <FeaturedArticle post={featured} />}
            <h2 className="sr-only">{page === 1 ? "Latest articles" : `Articles, page ${page}`}</h2>
            <ArticleGrid posts={articles} />
            <Pagination base="/blog" page={page} totalPages={totalPages} />
          </>
        )}
      </ListingSection>
    </>
  );
}

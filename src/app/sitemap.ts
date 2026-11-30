import type { MetadataRoute } from "next";
import { getArticleIndex } from "@/lib/articles";
import { getPosts } from "@/lib/blog";
import { fetchCategories, fetchTags } from "@/lib/wordpress/api";
import { duringBuild } from "@/lib/wordpress/client";
import { SERVICES, SITE } from "@/lib/site";

export const revalidate = 300;

const PATHS = [
  "",
  "/about-us",
  "/our-services",
  ...SERVICES.map((s) => `/${s.slug}`),
  "/blog",
  "/contact-us",
  "/privacy-policy",
  "/terms-conditions",
  "/copyright-intellectual-property",
  "/book-cover-design-lp",
  "/book-publishing-services-lp1",
  "/book-publishing-services-lp2",
  "/childrens-book-publishing-illustration-lp",
  "/christian-book-publishing-lp",
];

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  // A deployment must not fail if WordPress is down. Later refreshes that fail keep the previous sitemap.
  const [articles, categories, tags] = await Promise.all([
    duringBuild(getArticleIndex, getPosts().map((p) => ({ slug: p.slug, date: 0, modified: p.modified || p.published }))),
    duringBuild(fetchCategories, []),
    duringBuild(fetchTags, []),
  ]);
  const now = new Date();
  const date = (value: string) => (value && !Number.isNaN(Date.parse(value)) ? new Date(value) : now);

  return [
    ...PATHS.map((p) => ({ url: `${SITE.url}${p}`, lastModified: now })),
    ...articles.map((p) => ({ url: `${SITE.url}/blog/${p.slug}`, lastModified: date(p.modified) })),
    ...categories.filter((c) => c.count && c.slug !== "uncategorized").map((c) => ({ url: `${SITE.url}/blog/category/${c.slug}`, lastModified: now })),
    ...tags.filter((t) => t.count).map((t) => ({ url: `${SITE.url}/blog/tag/${t.slug}`, lastModified: now })),
  ];
}

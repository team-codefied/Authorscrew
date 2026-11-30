import { cache } from "react";
import { formatDate, getPost, getPostImage, getPosts, readingMinutes, type BlogBlock } from "@/lib/blog";
import { fetchPostBySlug, fetchPostIndex, fetchPosts, fetchRelatedPosts } from "@/lib/wordpress/api";
import { duringBuild, isBuild, WP_API_URL } from "@/lib/wordpress/client";
import { decodeEntities, sanitizeContent, toText, truncate } from "@/lib/wordpress/html";
import type { WpAuthor, WpEmbedError, WpMedia, WpPost, WpTerm } from "@/lib/wordpress/types";
import { SITE } from "@/lib/site";

/**
 * One article model for the whole blog. Posts come from WordPress; the articles that shipped with the
 * website ("legacy") are merged in until a WordPress post with the same slug replaces them.
 */

export { formatDate };

export const PAGE_SIZE = 9;

export type Term = { name: string; slug: string };
export type Picture = { src: string; alt: string; width: number; height: number };

export type ArticleCard = {
  slug: string;
  title: string;
  excerpt: string;
  date: string;
  modified: string;
  image: Picture | null;
  author: string;
  categories: Term[];
};

export type ArticleSeo = { title: string; description: string; canonical: string; image: string; noindex: boolean };

export type Article = ArticleCard & {
  tags: Term[];
  authorBio: string;
  authorAvatar: string | null;
  readingMinutes: number;
  seo: ArticleSeo;
  body: { kind: "html"; html: string } | { kind: "blocks"; blocks: BlogBlock[] };
  related: ArticleCard[];
};

export const FALLBACK_SOCIAL_IMAGE = "/images/services/blog-banner.webp";

const isError = (v: unknown): v is WpEmbedError => !!v && typeof v === "object" && "code" in v;

function embeddedAuthor(post: WpPost): WpAuthor | null {
  const a = post._embedded?.author?.[0];
  return a && !isError(a) ? a : null;
}

function embeddedImage(post: WpPost, title: string): Picture | null {
  const m = post._embedded?.["wp:featuredmedia"]?.[0] as WpMedia | WpEmbedError | undefined;
  if (!m || isError(m) || !m.source_url) return null;
  return { src: m.source_url, alt: m.alt_text?.trim() || title, width: m.media_details?.width || 1200, height: m.media_details?.height || 675 };
}

function embeddedTerms(post: WpPost, taxonomy: "category" | "post_tag"): Term[] {
  return (post._embedded?.["wp:term"] ?? [])
    .flat()
    .filter((t: WpTerm) => t?.taxonomy === taxonomy && t.slug !== "uncategorized")
    .map((t) => ({ name: decodeEntities(t.name), slug: t.slug }));
}

const iso = (gmt: string) => (gmt ? `${gmt.replace(/Z$/, "")}Z` : "");

/** WordPress's default author is often just "admin"; show the company name in that case. */
const authorName = (name?: string) => (!name || /^admin(istrator)?$/i.test(name) ? SITE.name : decodeEntities(name));

export function toCard(post: WpPost): ArticleCard {
  const title = toText(post.title.rendered) || "Untitled";
  return {
    slug: post.slug,
    title,
    excerpt: truncate(toText(post.excerpt?.rendered ?? ""), 170),
    date: iso(post.date_gmt || post.date),
    modified: iso(post.modified_gmt || post.modified),
    image: embeddedImage(post, title),
    author: authorName(embeddedAuthor(post)?.name),
    categories: embeddedTerms(post, "category"),
  };
}

/** Card for one of the articles bundled with the website. */
export function getBundledCard(slug: string): ArticleCard | null {
  const p = getPost(slug);
  if (!p) return null;
  const src = getPostImage(slug);
  return {
    slug,
    title: p.title,
    excerpt: truncate(p.description, 170),
    date: p.published,
    modified: p.modified || p.published,
    image: src ? { src, alt: p.title, width: 1200, height: 675 } : null,
    author: SITE.name,
    categories: [],
  };
}

type IndexEntry = { slug: string; date: number; modified: string; wpId?: number; sticky?: boolean };

/** Every article (both sources), newest first. WordPress wins when slugs match. */
export const getArticleIndex = cache(async (): Promise<IndexEntry[]> => {
  const wp = await duringBuild(fetchPostIndex, []);
  const wpSlugs = new Set(wp.map((p) => p.slug));
  const entries: IndexEntry[] = [
    ...wp.map((p) => ({ slug: p.slug, date: Date.parse(iso(p.date_gmt)) || 0, modified: iso(p.modified_gmt), wpId: p.id, sticky: p.sticky })),
    ...getPosts()
      .filter((p) => !wpSlugs.has(p.slug))
      .map((p) => ({ slug: p.slug, date: Date.parse(p.published) || 0, modified: p.modified || p.published })),
  ];
  return entries.sort((a, b) => b.date - a.date);
});

/** Turns index rows into cards, downloading only the WordPress posts that are actually shown. */
async function cardsFor(entries: IndexEntry[]): Promise<ArticleCard[]> {
  const ids = entries.flatMap((e) => (e.wpId ? [e.wpId] : []));
  const posts = ids.length ? await duringBuild(async () => (await fetchPosts({ include: ids, perPage: ids.length })).items, []) : [];
  const byId = new Map(posts.map((p) => [p.id, toCard(p)]));
  return entries.flatMap((e) => (e.wpId ? (byId.get(e.wpId) ?? []) : (getBundledCard(e.slug) ?? [])));
}

/** Blog listing: one featured article (sticky, otherwise newest) followed by a paginated grid. */
export async function getListing(page: number) {
  const index = await getArticleIndex();
  const featured = index.find((e) => e.sticky) ?? index[0];
  const rest = index.filter((e) => e !== featured);
  const totalPages = Math.max(1, Math.ceil(rest.length / PAGE_SIZE));
  const slice = rest.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const cards = await cardsFor(page === 1 && featured ? [featured, ...slice] : slice);
  const lead = page === 1 && featured && cards[0]?.slug === featured.slug ? cards[0] : null;
  return { featured: lead, articles: lead ? cards.slice(1) : cards, totalPages };
}

const isoOrEmpty = (v: string) => (v && !Number.isNaN(Date.parse(v)) ? v : "");

/** SEO plugin values win; otherwise fall back to the post's own title, excerpt and featured image. */
function seoFor(post: WpPost, card: ArticleCard, text: string): ArticleSeo {
  const plugin = post.authorscrew_seo ?? undefined;
  const yoast = post.yoast_head_json;
  // Yoast appends the CMS site name ("Title - cms"); this site adds its own suffix.
  const yoastTitle = yoast?.title ? decodeEntities(yoast.title).replace(/\s+[-–—|]\s+cms\s*$/i, "") : "";
  const title = decodeEntities(plugin?.title || yoastTitle || card.title).trim();
  const description = truncate(decodeEntities(plugin?.description || yoast?.description || card.excerpt || text).trim(), 160);

  let canonical = `/blog/${post.slug}`;
  const custom = plugin?.canonical || yoast?.canonical;
  if (custom) {
    try {
      const url = new URL(custom);
      // A canonical that points somewhere other than the CMS is a deliberate cross-site canonical.
      if (url.host !== new URL(WP_API_URL).host) canonical = url.toString();
    } catch {
      /* ignore malformed values */
    }
  }
  return {
    title,
    description,
    canonical,
    image: plugin?.image || yoast?.og_image?.[0]?.url || card.image?.src || FALLBACK_SOCIAL_IMAGE,
    noindex: plugin ? !!plugin.noindex : yoast?.robots?.index === "noindex",
  };
}

async function fromWordPress(post: WpPost): Promise<Article> {
  const card = toCard(post);
  const author = embeddedAuthor(post);
  const html = sanitizeContent(post.content?.rendered ?? "");
  const text = toText(html);
  // Related articles are optional decoration: never fail the article because of them.
  let related: ArticleCard[] = await fetchRelatedPosts(post).then((p) => p.map(toCard)).catch(() => []);
  if (related.length < 3) {
    const extra = getPosts()
      .filter((p) => p.slug !== post.slug && !related.some((r) => r.slug === p.slug))
      .slice(0, 3 - related.length)
      .flatMap((p) => getBundledCard(p.slug) ?? []);
    related = [...related, ...extra];
  }
  return {
    ...card,
    excerpt: toText(post.excerpt?.rendered ?? ""),
    tags: embeddedTerms(post, "post_tag"),
    authorBio: decodeEntities(author?.description ?? ""),
    authorAvatar: author?.avatar_urls?.["96"] ?? null,
    readingMinutes: Math.max(1, Math.round(text.split(/\s+/).length / 220)),
    seo: seoFor(post, card, text),
    body: { kind: "html", html },
    related,
  };
}

async function fromLegacy(slug: string): Promise<Article | null> {
  const post = getPost(slug);
  const card = getBundledCard(slug);
  if (!post || !card) return null;
  const related = await cardsFor((await getArticleIndex().catch(() => [])).filter((e) => e.slug !== slug).slice(0, 3)).catch(() => []);
  return {
    ...card,
    excerpt: post.description,
    modified: isoOrEmpty(post.modified) || card.date,
    tags: [],
    authorBio: "",
    authorAvatar: null,
    readingMinutes: readingMinutes(post),
    seo: {
      title: post.seoTitle || post.title,
      description: post.description,
      canonical: `/blog/${slug}`,
      image: card.image?.src ?? FALLBACK_SOCIAL_IMAGE,
      noindex: false,
    },
    body: { kind: "blocks", blocks: post.blocks },
    related: related.length ? related : getPosts().filter((p) => p.slug !== slug).slice(0, 3).flatMap((p) => getBundledCard(p.slug) ?? []),
  };
}

/** A single article by slug, or null when it does not exist in either source. */
export const getArticle = cache(async (slug: string): Promise<Article | null> => {
  let post: WpPost | null = null;
  try {
    post = await fetchPostBySlug(slug);
  } catch (error) {
    // WordPress is down: bundled articles still work; otherwise keep the cached page (or show the error page).
    const legacy = await fromLegacy(slug);
    if (legacy || isBuild()) return legacy;
    throw error;
  }
  return post ? fromWordPress(post) : fromLegacy(slug);
});

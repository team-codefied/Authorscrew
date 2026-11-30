import { WpError, wpFetch, wpList } from "./client";
import type { Paginated, WpAuthor, WpIndexRow, WpMedia, WpPost, WpTerm } from "./types";

/** Everything a card needs, without the (large) article body. `_links` is required for `_embed`. */
const CARD_FIELDS = "id,slug,date,date_gmt,modified,modified_gmt,title,excerpt,sticky,_links,_embedded";

type PostFilter = { page?: number; perPage?: number; category?: number; tag?: number; include?: number[]; exclude?: number[] };

/** One page of published posts, newest first. */
export function fetchPosts({ page = 1, perPage = 10, category, tag, include, exclude }: PostFilter = {}): Promise<Paginated<WpPost>> {
  return wpList<WpPost>(
    "posts",
    {
      _embed: "author,wp:featuredmedia,wp:term",
      _fields: CARD_FIELDS,
      page,
      per_page: perPage,
      categories: category,
      tags: tag,
      include: include?.length ? include.join(",") : undefined,
      exclude: exclude?.length ? exclude.join(",") : undefined,
    },
    ["wp:posts"],
  );
}

export const fetchPostsByCategory = (category: number, page = 1, perPage = 9) => fetchPosts({ category, page, perPage });

export const fetchPostsByTag = (tag: number, page = 1, perPage = 9) => fetchPosts({ tag, page, perPage });

/** Id, slug and dates of every published post (paged 100 at a time). */
export async function fetchPostIndex(): Promise<WpIndexRow[]> {
  const query = { _fields: "id,slug,date_gmt,modified_gmt,sticky", per_page: 100 };
  const first = await wpList<WpIndexRow>("posts", { ...query, page: 1 }, ["wp:posts"]);
  const rest = await Promise.all(
    Array.from({ length: Math.max(0, first.totalPages - 1) }, (_, i) => wpList<WpIndexRow>("posts", { ...query, page: i + 2 }, ["wp:posts"])),
  );
  return [first, ...rest].flatMap((r) => r.items);
}

/** Full single post, or null when no published post has this slug. */
export async function fetchPostBySlug(slug: string): Promise<WpPost | null> {
  const { items } = await wpList<WpPost>("posts", { slug, _embed: "author,wp:featuredmedia,wp:term" }, ["wp:posts", `wp:post:${slug}`.slice(0, 250)]);
  return items[0] ?? null;
}

/** Posts sharing a category with the given one, topped up with the latest posts. */
export async function fetchRelatedPosts(post: Pick<WpPost, "id" | "categories">, limit = 3): Promise<WpPost[]> {
  const found: WpPost[] = [];
  if (post.categories?.length) {
    const { items } = await wpList<WpPost>(
      "posts",
      { _embed: "author,wp:featuredmedia,wp:term", _fields: CARD_FIELDS, categories: post.categories.join(","), exclude: post.id, per_page: limit },
      ["wp:posts"],
    );
    found.push(...items);
  }
  if (found.length < limit) {
    const { items } = await fetchPosts({ perPage: limit - found.length, exclude: [post.id, ...found.map((p) => p.id)] });
    found.push(...items);
  }
  return found;
}

async function fetchTerms(taxonomy: "categories" | "tags"): Promise<WpTerm[]> {
  const { items } = await wpList<WpTerm>(
    taxonomy,
    { per_page: 100, hide_empty: true, orderby: "count", order: "desc", _fields: "id,name,slug,taxonomy,description,count" },
    ["wp:terms"],
  );
  return items;
}

export const fetchCategories = () => fetchTerms("categories");
export const fetchTags = () => fetchTerms("tags");

async function fetchTerm(taxonomy: "categories" | "tags", slug: string): Promise<WpTerm | null> {
  const { items } = await wpList<WpTerm>(taxonomy, { slug, _fields: "id,name,slug,taxonomy,description,count" }, ["wp:terms"]);
  return items[0] ?? null;
}

export const fetchCategoryBySlug = (slug: string) => fetchTerm("categories", slug);
export const fetchTagBySlug = (slug: string) => fetchTerm("tags", slug);

/** Returns null when the resource does not exist or is private (many hosts block /users). */
async function optional<T>(path: string, tags: string[]): Promise<T | null> {
  try {
    return (await wpFetch<T>(path, {}, tags)).data;
  } catch (error) {
    if (error instanceof WpError && [401, 403, 404].includes(error.status)) return null;
    throw error;
  }
}

export const fetchAuthor = (id: number) => optional<WpAuthor>(`users/${id}`, ["wp:authors"]);

/** Featured image details. Posts fetched with `_embed` already include this. */
export const fetchMedia = (id: number) => optional<WpMedia>(`media/${id}`, ["wp:media"]);

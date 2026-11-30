/** Shapes returned by the WordPress REST API (only the fields this site reads). */

export type WpRendered = { rendered: string; protected?: boolean };

export type WpAuthor = {
  id: number;
  name: string;
  slug?: string;
  description?: string;
  url?: string;
  avatar_urls?: Record<string, string>;
};

export type WpMedia = {
  id: number;
  source_url: string;
  alt_text?: string;
  media_details?: {
    width?: number;
    height?: number;
    sizes?: Record<string, { source_url: string; width: number; height: number }>;
  };
};

export type WpTerm = {
  id: number;
  name: string;
  slug: string;
  taxonomy: "category" | "post_tag" | string;
  description?: string;
  count?: number;
};

/** An embedded relation that WordPress refused to expose (private author, deleted media...). */
export type WpEmbedError = { code: string; message: string };

/** Subset of Yoast SEO's `yoast_head_json`. */
export type YoastHead = {
  title?: string;
  description?: string;
  canonical?: string;
  og_title?: string;
  og_description?: string;
  og_image?: { url: string; width?: number; height?: number }[];
  twitter_title?: string;
  twitter_description?: string;
  twitter_image?: string;
  robots?: { index?: string; follow?: string };
};

/** Added by the AuthorScrew Headless plugin; works with Rank Math or Yoast stored fields. */
export type PluginSeo = {
  title?: string;
  description?: string;
  canonical?: string;
  image?: string;
  noindex?: boolean;
};

export type WpPost = {
  id: number;
  slug: string;
  status?: string;
  date: string;
  date_gmt: string;
  modified: string;
  modified_gmt: string;
  title: WpRendered;
  excerpt: WpRendered;
  content?: WpRendered;
  sticky?: boolean;
  author?: number;
  featured_media?: number;
  categories?: number[];
  tags?: number[];
  yoast_head_json?: YoastHead;
  authorscrew_seo?: PluginSeo | null;
  _embedded?: {
    author?: (WpAuthor | WpEmbedError)[];
    "wp:featuredmedia"?: (WpMedia | WpEmbedError)[];
    "wp:term"?: WpTerm[][];
  };
};

/** Lightweight row used to build the merged listing without downloading every article. */
export type WpIndexRow = Pick<WpPost, "id" | "slug" | "date_gmt" | "modified_gmt"> & { sticky?: boolean };

export type Paginated<T> = { items: T[]; total: number; totalPages: number };

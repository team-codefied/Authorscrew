import type { Paginated } from "./types";

/** Server-side only. The API is public, so the default is safe to commit; override per environment. */
export const WP_API_URL = (process.env.WORDPRESS_API_URL || "https://cms.authorscrew.com/wp-json/wp/v2").replace(/\/+$/, "");

/** Fallback refresh interval; the publish webhook refreshes content immediately. */
export const WP_REVALIDATE_SECONDS = 300;

/** Cache tag shared by every WordPress request, cleared by /api/revalidate. */
export const WP_TAG = "wordpress";

export class WpError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = "WpError";
  }
}

export const isBuild = () => process.env.NEXT_PHASE === "phase-production-build";

type Query = Record<string, string | number | boolean | undefined>;

export async function wpFetch<T>(path: string, query: Query = {}, tags: string[] = []): Promise<{ data: T; total: number; totalPages: number }> {
  const url = new URL(`${WP_API_URL}/${path}`);
  for (const [k, v] of Object.entries(query)) if (v !== undefined) url.searchParams.set(k, String(v));
  // The address changes every minute so that a cache in front of WordPress (the host's CDN), or an
  // old entry in the Next.js data cache, can never keep answering with an outdated list of posts.
  url.searchParams.set("cb", String(Math.floor(Date.now() / 60_000)));

  let res: Response;
  try {
    res = await fetch(url, {
      headers: { Accept: "application/json" },
      next: { revalidate: WP_REVALIDATE_SECONDS, tags: [WP_TAG, ...tags] },
      signal: AbortSignal.timeout(12_000),
    });
  } catch (cause) {
    console.error("[wordpress] request failed", url.pathname, cause);
    throw new WpError("WordPress is unreachable", 0);
  }

  if (!res.ok) {
    if (res.status !== 404) console.error("[wordpress] bad response", res.status, url.pathname);
    throw new WpError(`WordPress responded ${res.status}`, res.status);
  }

  const data = (await res.json().catch(() => {
    throw new WpError("WordPress returned invalid JSON", res.status);
  })) as T;

  return {
    data,
    total: Number(res.headers.get("x-wp-total") ?? 0),
    totalPages: Number(res.headers.get("x-wp-totalpages") ?? 0),
  };
}

export async function wpList<T>(path: string, query: Query = {}, tags: string[] = []): Promise<Paginated<T>> {
  const { data, total, totalPages } = await wpFetch<T[]>(path, query, tags);
  if (!Array.isArray(data)) throw new WpError("Unexpected WordPress response", 200);
  return { items: data, total, totalPages };
}

/**
 * Runs a WordPress read that has a usable fallback.
 * During `next build` an outage must not fail the deployment, so the fallback is used.
 * At runtime the error is re-thrown: Next.js then keeps serving the last good (cached) page.
 */
export async function duringBuild<T>(read: () => Promise<T>, fallback: T): Promise<T> {
  try {
    return await read();
  } catch (error) {
    if (isBuild()) return fallback;
    throw error;
  }
}

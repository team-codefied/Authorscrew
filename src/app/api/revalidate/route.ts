import { createHash, timingSafeEqual } from "node:crypto";
import { revalidatePath, revalidateTag } from "next/cache";
import { NextResponse } from "next/server";
import { WP_TAG } from "@/lib/wordpress/client";

const digest = (value: string) => createHash("sha256").update(value).digest();

function authorised(req: Request, secret: string) {
  const header = req.headers.get("x-webhook-secret") ?? req.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ?? "";
  return !!header && timingSafeEqual(digest(header.trim()), digest(secret));
}

/**
 * Called by WordPress when content is published, updated or deleted.
 * POST with the header `x-webhook-secret: <WORDPRESS_WEBHOOK_SECRET>`.
 */
export async function POST(req: Request) {
  const secret = process.env.WORDPRESS_WEBHOOK_SECRET?.trim();
  if (!secret || secret.length < 16) {
    console.error("[revalidate] WORDPRESS_WEBHOOK_SECRET is missing or shorter than 16 characters");
    return NextResponse.json({ ok: false, error: "Revalidation is not configured." }, { status: 503 });
  }
  if (!authorised(req, secret)) return NextResponse.json({ ok: false, error: "Unauthorized." }, { status: 401 });

  const body = (await req.json().catch(() => ({}))) as { event?: unknown };

  // Drop every cached WordPress response at once, then the pages built from them. One post can appear
  // on listings, category and tag pages, related articles and the sitemap, so everything is refreshed.
  revalidateTag(WP_TAG, { expire: 0 });
  // Layout tags are derived from the file path, so the route group is part of it.
  revalidatePath("/(site)/blog", "layout");
  revalidatePath("/sitemap.xml");

  console.log("[revalidate]", typeof body.event === "string" ? body.event.slice(0, 60) : "manual");
  return NextResponse.json({ ok: true, revalidated: true, at: new Date().toISOString() });
}

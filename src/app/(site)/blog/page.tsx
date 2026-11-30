import type { Metadata } from "next";
import { IndexView } from "@/components/blog/IndexView";

export const revalidate = 300;

const title = "Blog";
const description = "Expert insights, writing tips, publishing guidance and marketing strategies for aspiring and published authors.";

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: "/blog" },
  openGraph: { type: "website", title, description, url: "/blog", images: ["/images/services/blog-banner.webp"] },
  twitter: { card: "summary_large_image", title, description, images: ["/images/services/blog-banner.webp"] },
};

export default function BlogIndex() {
  return <IndexView page={1} />;
}

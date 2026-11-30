import type { Metadata } from "next";
import { pageNumber, termMetadata, TermView } from "@/components/blog/taxonomy";

export const revalidate = 300;

export function generateStaticParams() {
  return [];
}

type Props = { params: Promise<{ slug: string; page: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug, page } = await params;
  return termMetadata("tag", slug, Number(page) || 1);
}

export default async function TagPagedPage({ params }: Props) {
  const { slug, page } = await params;
  return <TermView kind="tag" slug={slug} page={pageNumber(page, `/blog/tag/${slug}`)} />;
}

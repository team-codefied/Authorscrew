import type { Metadata } from "next";
import { pageNumber, termMetadata, TermView } from "@/components/blog/taxonomy";

export const revalidate = 300;

export function generateStaticParams() {
  return [];
}

type Props = { params: Promise<{ slug: string; page: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug, page } = await params;
  return termMetadata("category", slug, Number(page) || 1);
}

export default async function CategoryPagedPage({ params }: Props) {
  const { slug, page } = await params;
  return <TermView kind="category" slug={slug} page={pageNumber(page, `/blog/category/${slug}`)} />;
}

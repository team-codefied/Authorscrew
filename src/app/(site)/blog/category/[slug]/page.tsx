import type { Metadata } from "next";
import { termMetadata, termParams, TermView } from "@/components/blog/taxonomy";

export const revalidate = 300;

export function generateStaticParams() {
  return termParams("category");
}

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return termMetadata("category", (await params).slug);
}

export default async function CategoryPage({ params }: Props) {
  return <TermView kind="category" slug={(await params).slug} />;
}

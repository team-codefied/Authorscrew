import type { Metadata } from "next";
import { termMetadata, termParams, TermView } from "@/components/blog/taxonomy";

export const revalidate = 300;

export function generateStaticParams() {
  return termParams("tag");
}

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return termMetadata("tag", (await params).slug);
}

export default async function TagPage({ params }: Props) {
  return <TermView kind="tag" slug={(await params).slug} />;
}

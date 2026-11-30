import type { Metadata } from "next";
import { IndexView } from "@/components/blog/IndexView";
import { pageNumber } from "@/components/blog/taxonomy";

export const revalidate = 300;

export function generateStaticParams() {
  return [];
}

type Props = { params: Promise<{ page: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { page } = await params;
  return {
    title: `Blog - Page ${page}`,
    description: `Page ${page} of the Authors Crew blog: writing, publishing and book marketing advice for authors.`,
    alternates: { canonical: `/blog/page/${page}` },
  };
}

export default async function BlogIndexPage({ params }: Props) {
  return <IndexView page={pageNumber((await params).page, "/blog")} />;
}

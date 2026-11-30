import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArticleBody } from "@/components/blog/ArticleBody";
import { absoluteUrl, breadcrumbLd, JsonLd } from "@/components/blog/JsonLd";
import { ShareLinks } from "@/components/blog/ShareLinks";
import { BlogCard } from "@/components/BlogCard";
import { PageHero } from "@/components/Decor";
import { LeadForm } from "@/components/LeadForm";
import { Container, LinkButton } from "@/components/ui";
import { formatDate, getArticle, getArticleIndex } from "@/lib/articles";
import { SITE } from "@/lib/site";

export const revalidate = 300;
// Articles published after the deployment are rendered on first visit, then cached.
export const dynamicParams = true;

export async function generateStaticParams() {
  const index = await getArticleIndex().catch(() => []);
  return index.slice(0, 40).map((p) => ({ slug: p.slug }));
}

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const article = await getArticle((await params).slug);
  if (!article) return { title: "Article not found", robots: { index: false } };
  const { seo } = article;
  return {
    // The site template appends " | Authors Crew"; skip it when the title is long or already branded.
    title: seo.title.length > 58 || /authors ?crew/i.test(seo.title) ? { absolute: seo.title } : seo.title,
    description: seo.description,
    alternates: { canonical: seo.canonical },
    robots: seo.noindex ? { index: false, follow: true } : { index: true, follow: true, "max-image-preview": "large" },
    openGraph: {
      type: "article",
      siteName: SITE.name,
      title: seo.title,
      description: seo.description,
      url: seo.canonical,
      publishedTime: article.date || undefined,
      modifiedTime: article.modified || undefined,
      authors: [article.author],
      tags: article.tags.map((t) => t.name),
      images: [{ url: seo.image, alt: article.image?.alt ?? article.title }],
    },
    twitter: { card: "summary_large_image", title: seo.title, description: seo.description, images: [seo.image] },
  };
}

export default async function BlogArticlePage({ params }: Props) {
  const article = await getArticle((await params).slug);
  if (!article) notFound();
  const url = absoluteUrl(`/blog/${article.slug}`);
  const category = article.categories[0];

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    headline: article.title,
    description: article.seo.description,
    datePublished: article.date || undefined,
    dateModified: article.modified || article.date || undefined,
    mainEntityOfPage: url,
    image: [absoluteUrl(article.seo.image)],
    articleSection: category?.name,
    keywords: article.tags.length ? article.tags.map((t) => t.name).join(", ") : undefined,
    author: article.author === SITE.name ? { "@type": "Organization", name: SITE.name, url: SITE.url } : { "@type": "Person", name: article.author },
    publisher: { "@type": "Organization", name: SITE.name, logo: { "@type": "ImageObject", url: absoluteUrl("/images/logo.png") } },
  };

  return (
    <>
      <JsonLd data={jsonLd} />
      <JsonLd
        data={breadcrumbLd([
          { name: "Home", path: "/" },
          { name: "Blog", path: "/blog" },
          ...(category ? [{ name: category.name, path: `/blog/category/${category.slug}` }] : []),
          { name: article.title, path: `/blog/${article.slug}` },
        ])}
      />

      <PageHero
        title={article.title}
        crumbs={[
          { label: "Home", href: "/" },
          { label: "Blog", href: "/blog" },
          ...(category ? [{ label: category.name, href: `/blog/category/${category.slug}` }] : []),
          { label: "Article" },
        ]}
        eyebrow={category?.name}
      >
        <p className="mt-6 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-white/85">
          <span>By {article.author}</span>
          {article.date && (
            <>
              <span aria-hidden>&middot;</span>
              <time dateTime={article.date}>{formatDate(article.date)}</time>
            </>
          )}
          <span aria-hidden>&middot;</span>
          <span>{article.readingMinutes} min read</span>
        </p>
      </PageHero>

      <article className="py-12 sm:py-16">
        <Container>
          <div className="mx-auto max-w-3xl">
            {article.image && (
              <figure className="mb-10">
                <Image
                  src={article.image.src}
                  alt={article.image.alt}
                  width={article.image.width}
                  height={article.image.height}
                  priority
                  sizes="(min-width:768px) 720px, 100vw"
                  className="h-auto w-full rounded-3xl shadow-[var(--shadow-lift)]"
                />
              </figure>
            )}

            <ArticleBody body={article.body} />

            {article.tags.length > 0 && (
              <ul aria-label="Tags" className="mt-10 flex flex-wrap gap-2">
                {article.tags.map((t) => (
                  <li key={t.slug}>
                    <Link href={`/blog/tag/${t.slug}`} className="inline-block rounded-full bg-mist px-4 py-1.5 text-sm font-semibold text-navy ring-1 ring-slate-200 transition hover:bg-navy hover:text-white">
                      #{t.name}
                    </Link>
                  </li>
                ))}
              </ul>
            )}

            {article.categories.length > 0 && (
              <p className="mt-5 text-sm text-slate-600">
                Filed under:{" "}
                {article.categories.map((c, i) => (
                  <span key={c.slug}>
                    {i > 0 && ", "}
                    <Link href={`/blog/category/${c.slug}`} className="font-semibold text-teal-dark hover:underline">{c.name}</Link>
                  </span>
                ))}
              </p>
            )}

            <div className="mt-8 border-y border-slate-200 py-6">
              <ShareLinks url={url} title={article.title} />
            </div>

            <aside aria-label="About the author" className="mt-8 flex items-start gap-5 rounded-3xl bg-paper p-6 ring-1 ring-slate-100">
              {article.authorAvatar ? (
                <Image src={article.authorAvatar} alt="" width={64} height={64} className="size-16 shrink-0 rounded-full ring-4 ring-white" />
              ) : (
                <span aria-hidden className="grid size-16 shrink-0 place-items-center rounded-full bg-gradient-to-br from-navy to-teal font-serif text-2xl font-semibold text-white">
                  {article.author[0]}
                </span>
              )}
              <div>
                <p className="text-xs font-bold tracking-widest text-teal-dark uppercase">Written by</p>
                <p className="font-serif text-xl text-navy">{article.author}</p>
                <p className="mt-1 text-[15px] leading-relaxed text-slate-600">
                  {article.authorBio || "Authors Crew helps authors write, publish and market their books while keeping 100% of their rights and royalties."}
                </p>
              </div>
            </aside>

            <div className="mt-8">
              <LinkButton href="/blog" variant="outlineDark">&larr; Back to Blog</LinkButton>
            </div>
          </div>
        </Container>
      </article>

      <section className="bg-mist py-14 sm:py-16">
        <Container>
          <div className="mx-auto max-w-xl">
            <h2 className="mb-2 text-center font-serif text-3xl font-medium text-navy">Start Your Author Journey</h2>
            <p className="mb-6 text-center text-slate-600">Tell us about your book and a publishing consultant will get back to you within one business day.</p>
            <div className="rounded-2xl bg-white p-6 shadow-sm sm:p-8">
              <LeadForm variant="journey" submitLabel="Get Consultation" />
            </div>
          </div>
        </Container>
      </section>

      {article.related.length > 0 && (
        <section className="py-14 sm:py-16">
          <Container>
            <h2 className="mb-8 text-center font-serif text-3xl font-medium text-navy">Related Articles</h2>
            <ul className="grid gap-6 md:grid-cols-3">
              {article.related.map((p) => (
                <li key={p.slug}><BlogCard post={p} detailed /></li>
              ))}
            </ul>
          </Container>
        </section>
      )}
    </>
  );
}

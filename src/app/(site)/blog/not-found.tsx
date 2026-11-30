import { PageHero } from "@/components/Decor";
import { Container, LinkButton } from "@/components/ui";

export default function BlogNotFound() {
  return (
    <>
      <PageHero title="Article not found" crumbs={[{ label: "Home", href: "/" }, { label: "Blog", href: "/blog" }, { label: "Not found" }]} eyebrow="404" />
      <section className="py-16 sm:py-20">
        <Container className="text-center">
          <p className="mx-auto mb-8 max-w-xl text-lg leading-relaxed text-slate-600">This page may have been moved or removed. Browse our latest articles for writing, publishing and marketing advice.</p>
          <LinkButton href="/blog">Back to the Blog</LinkButton>
        </Container>
      </section>
    </>
  );
}

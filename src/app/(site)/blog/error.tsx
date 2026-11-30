"use client";

import { PageHero } from "@/components/Decor";
import { Container, LinkButton, buttonClass } from "@/components/ui";

/** Shown only when a page was never cached and the content service cannot be reached. */
export default function BlogError({ retry }: { error: Error & { digest?: string }; retry: () => void }) {
  return (
    <>
      <PageHero title="The blog is taking a short break" crumbs={[{ label: "Home", href: "/" }, { label: "Blog" }]} />
      <section className="py-16 sm:py-20">
        <Container className="text-center">
          <p className="mx-auto mb-8 max-w-xl text-lg leading-relaxed text-slate-600">We couldn’t load this page just now. Please try again in a few minutes.</p>
          <div className="flex flex-wrap justify-center gap-4">
            <button type="button" onClick={() => retry()} className={buttonClass("amber")}>Try again</button>
            <LinkButton href="/" variant="outlineDark">Back to Home</LinkButton>
          </div>
        </Container>
      </section>
    </>
  );
}

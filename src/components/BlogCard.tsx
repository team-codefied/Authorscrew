import Image from "next/image";
import Link from "next/link";
import { formatDate, type ArticleCard } from "@/lib/articles";

/** `detailed` adds the category, excerpt and author used on the blog pages. */
export function BlogCard({ post, detailed = false, eager = false }: { post: ArticleCard; detailed?: boolean; eager?: boolean }) {
  const href = `/blog/${post.slug}`;
  const category = post.categories[0];
  return (
    <article className="group relative flex h-full flex-col overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-slate-200 transition hover:-translate-y-1 hover:shadow-lg">
      <Link href={href} className="block aspect-[16/9] overflow-hidden bg-navy" tabIndex={-1} aria-hidden>
        {post.image ? (
          <Image src={post.image.src} alt="" loading={eager ? "eager" : undefined} width={800} height={450} sizes="(min-width:1024px) 33vw, (min-width:640px) 50vw, 100vw" className="h-full w-full object-cover transition group-hover:scale-105" />
        ) : (
          <div className="grid h-full place-items-center bg-gradient-to-br from-navy to-teal-dark p-6 text-center font-serif text-lg leading-snug text-white/90">{post.title}</div>
        )}
      </Link>
      <div className="flex flex-1 flex-col p-6">
        {detailed && category && (
          <Link href={`/blog/category/${category.slug}`} className="mb-3 self-start rounded-full bg-teal/10 px-3 py-1 text-xs font-bold tracking-wide text-teal-dark uppercase ring-1 ring-teal/20 transition hover:bg-teal hover:text-navy">
            {category.name}
          </Link>
        )}
        {post.date && <time dateTime={post.date} className="text-xs font-semibold tracking-wide text-teal-dark uppercase">{formatDate(post.date)}</time>}
        <h3 className={`mt-2 font-serif text-xl leading-snug text-navy ${detailed ? "" : "flex-1"}`}>
          <Link href={href} className="hover:text-teal-dark">{post.title}</Link>
        </h3>
        {detailed && (
          <>
            <p className="mt-3 line-clamp-3 flex-1 text-[15px] leading-relaxed text-slate-600">{post.excerpt}</p>
            <p className="mt-4 text-sm text-slate-500">By {post.author}</p>
          </>
        )}
        <Link href={href} className="mt-4 font-semibold text-teal-dark hover:underline">
          Read Article <span className="sr-only">: {post.title}</span> &rarr;
        </Link>
      </div>
    </article>
  );
}

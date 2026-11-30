import { CoverCalculator } from "@/components/CoverCalculator";
import { Inline } from "@/components/Inline";
import type { Article } from "@/lib/articles";
import type { BlogBlock } from "@/lib/blog";
import "./wp-content.css";

function Blocks({ blocks }: { blocks: BlogBlock[] }) {
  return blocks.map((b, i) => {
    switch (b.k) {
      case "h2":
        return <h2 key={i} className="mt-12 mb-4 font-serif text-3xl leading-tight font-medium text-navy">{b.text}</h2>;
      case "h3":
        return <h3 key={i} className="mt-8 mb-3 text-xl font-semibold text-navy">{b.text}</h3>;
      case "h4":
        return <h4 key={i} className="mt-6 mb-2 font-semibold text-navy">{b.text}</h4>;
      case "quote":
        return <blockquote key={i} className="my-6 border-l-4 border-teal bg-mist p-5 italic"><Inline text={b.text} /></blockquote>;
      case "ul":
      case "ol": {
        const List = b.k;
        return (
          <List key={i} className={`my-5 grid gap-2 pl-6 ${b.k === "ul" ? "list-disc" : "list-decimal"} marker:text-teal`}>
            {b.items.map((it, j) => (
              <li key={j}><Inline text={it} /></li>
            ))}
          </List>
        );
      }
      case "table": {
        const [head, ...rows] = b.rows;
        return (
          <div key={i} className="my-8 overflow-x-auto rounded-xl ring-1 ring-slate-200">
            <table className="w-full min-w-[32rem] text-left text-[15px]">
              <thead className="bg-navy text-white">
                <tr>{head.map((c, j) => <th key={j} scope="col" className="px-4 py-3 font-semibold"><Inline text={c.replace(/\*\*/g, "")} /></th>)}</tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {rows.map((r, j) => (
                  <tr key={j} className="odd:bg-white even:bg-mist">
                    {r.map((c, k) => <td key={k} className={`px-4 py-3 align-top ${k === 0 ? "font-medium text-navy" : ""}`}><Inline text={c} /></td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        );
      }
      case "calculator":
        return <CoverCalculator key={i} />;
      default:
        return <p key={i} className="my-5"><Inline text={b.text} /></p>;
    }
  });
}

/** Article text: sanitised WordPress (Gutenberg) HTML, or the bundled block format. */
export function ArticleBody({ body }: { body: Article["body"] }) {
  const base = "text-[17px] leading-[1.8] text-slate-700";
  return body.kind === "html" ? (
    <div className={`wp-content ${base}`} dangerouslySetInnerHTML={{ __html: body.html }} />
  ) : (
    <div className={base}>
      <Blocks blocks={body.blocks} />
    </div>
  );
}

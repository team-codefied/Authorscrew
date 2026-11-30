import sanitizeHtml from "sanitize-html";
import { SITE } from "@/lib/site";
import { WP_API_URL } from "./client";

const ENTITIES: Record<string, string> = {
  amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", hellip: "…", ndash: "–", mdash: "—",
  lsquo: "‘", rsquo: "’", ldquo: "“", rdquo: "”", copy: "©", reg: "®", trade: "™",
};

export function decodeEntities(value: string): string {
  return value.replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (all, e: string) => {
    if (e[0] !== "#") return ENTITIES[e.toLowerCase()] ?? all;
    const code = e[1].toLowerCase() === "x" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
    return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : all;
  });
}

/** Plain text from WordPress HTML (for titles, excerpts and meta descriptions). */
export function toText(html: string): string {
  const stripped = sanitizeHtml(html.replace(/<\/(p|h\d|li|div|figcaption)>|<br\s*\/?>/gi, "$& "), { allowedTags: [], allowedAttributes: {} });
  return decodeEntities(stripped).replace(/\s*\[(?:…|\.\.\.)\]/g, "…").replace(/\s+/g, " ").trim();
}

export function truncate(text: string, max: number): string {
  return text.length <= max ? text : `${text.slice(0, max - 1).replace(/\s+\S*$/, "")}…`;
}

const CMS_HOST = new URL(WP_API_URL).hostname;
const SITE_HOST = new URL(SITE.url).hostname;
const EMBED_HOSTS = ["www.youtube.com", "www.youtube-nocookie.com", "player.vimeo.com", "open.spotify.com", "w.soundcloud.com"];

/** Links written inside WordPress to another post point at the CMS; send readers to this site instead. */
function frontendHref(href: string): string {
  try {
    const url = new URL(href, `https://${CMS_HOST}`);
    if (url.hostname !== CMS_HOST || url.pathname.startsWith("/wp-")) return href;
    const parts = url.pathname.split("/").filter(Boolean);
    if (parts.length === 0) return "/blog";
    if ((parts[0] === "category" || parts[0] === "tag") && parts.length > 1) return `/blog/${parts[0]}/${parts[parts.length - 1]}${url.hash}`;
    return `/blog/${parts[parts.length - 1]}${url.hash}`;
  } catch {
    return href;
  }
}

/**
 * Cleans Gutenberg output before it is injected into the page: scripts, event handlers and unknown
 * embeds are removed, while block classes (layout, alignment, galleries, tables) are preserved.
 */
export function sanitizeContent(html: string): string {
  return sanitizeHtml(html, {
    allowedTags: [
      ...sanitizeHtml.defaults.allowedTags,
      "img", "figure", "figcaption", "picture", "source", "video", "audio", "track", "iframe",
      "h1", "h2", "del", "ins", "details", "summary", "u", "s",
    ],
    allowedAttributes: {
      "*": ["class", "id", "style", "title", "lang", "dir", "aria-label", "aria-hidden"],
      a: ["href", "name", "target", "rel", "download"],
      img: ["src", "srcset", "sizes", "alt", "width", "height", "loading", "decoding"],
      source: ["src", "srcset", "sizes", "type", "media"],
      video: ["src", "poster", "controls", "preload", "playsinline", "muted", "loop", "width", "height"],
      audio: ["src", "controls", "preload", "loop"],
      track: ["src", "kind", "srclang", "label", "default"],
      iframe: ["src", "width", "height", "title", "allow", "allowfullscreen", "loading", "referrerpolicy"],
      ol: ["start", "reversed", "type"],
      li: ["value"],
      th: ["colspan", "rowspan", "scope", "headers"],
      td: ["colspan", "rowspan", "headers"],
      col: ["span"],
      details: ["open"],
    },
    allowedStyles: {
      "*": {
        "text-align": [/^(left|right|center|justify)$/],
        width: [/^\d+(\.\d+)?(px|%|em|rem)$/],
        height: [/^\d+(\.\d+)?(px|%|em|rem)$/, /^auto$/],
        "flex-basis": [/^\d+(\.\d+)?(px|%|em|rem)$/],
        "aspect-ratio": [/^[\d./\s]+$/],
        "object-fit": [/^(cover|contain)$/],
        color: [/^#[0-9a-f]{3,8}$/i, /^rgba?\([\d\s.,%]+\)$/i],
        "background-color": [/^#[0-9a-f]{3,8}$/i, /^rgba?\([\d\s.,%]+\)$/i],
      },
    },
    allowedSchemes: ["https", "http", "mailto", "tel"],
    allowedSchemesByTag: { img: ["https", "http"] },
    allowProtocolRelative: false,
    allowedIframeHostnames: EMBED_HOSTS,
    transformTags: {
      // The article title is the page's only H1.
      h1: "h2",
      a: (tagName, attribs) => {
        const href = attribs.href ? frontendHref(attribs.href) : undefined;
        const external = !!href && /^https?:/i.test(href) && new URL(href).hostname !== SITE_HOST;
        const rel = new Set((attribs.rel ?? "").split(/\s+/).filter(Boolean));
        if (external || attribs.target === "_blank") rel.add("noopener").add("noreferrer");
        return {
          tagName,
          attribs: { ...attribs, ...(href ? { href } : {}), ...(rel.size ? { rel: [...rel].join(" ") } : {}) },
        };
      },
      img: (tagName, attribs) => ({ tagName, attribs: { ...attribs, alt: attribs.alt ?? "", loading: "lazy", decoding: "async" } }),
      iframe: (tagName, attribs) => ({ tagName, attribs: { ...attribs, loading: "lazy", title: attribs.title || "Embedded media" } }),
    },
    exclusiveFilter: (frame) => frame.tag === "iframe" && !frame.attribs.src,
  });
}

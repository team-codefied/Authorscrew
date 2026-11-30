"use client";

import { useState } from "react";

const btn = "grid size-11 place-items-center rounded-full bg-white text-navy ring-1 ring-slate-200 transition hover:-translate-y-0.5 hover:bg-navy hover:text-white";

function Icon({ d, stroke = false }: { d: string; stroke?: boolean }) {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden fill={stroke ? "none" : "currentColor"} stroke={stroke ? "currentColor" : "none"} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d={d} />
    </svg>
  );
}

export function ShareLinks({ url, title }: { url: string; title: string }) {
  const [copied, setCopied] = useState(false);
  const u = encodeURIComponent(url);
  const t = encodeURIComponent(title);
  const links = [
    { label: "Share on X", href: `https://twitter.com/intent/tweet?url=${u}&text=${t}`, d: "M17.7 4h2.9l-6.3 7.2L21.7 20h-5.8l-4.5-5.9L6.2 20H3.3l6.7-7.7L2.9 4h5.9l4.1 5.4zm-1 14.2h1.6L7.8 5.7H6.1z" },
    { label: "Share on Facebook", href: `https://www.facebook.com/sharer/sharer.php?u=${u}`, d: "M13.5 21v-7.5h2.6l.5-3h-3.1V8.6c0-.9.3-1.5 1.6-1.5h1.6V4.4c-.3 0-1.2-.1-2.3-.1-2.3 0-3.9 1.4-3.9 4v2.2H7.9v3h2.6V21z" },
    { label: "Share on LinkedIn", href: `https://www.linkedin.com/sharing/share-offsite/?url=${u}`, d: "M6.9 8.8H3.8V20h3.1zM5.4 3.6a1.8 1.8 0 1 0 0 3.7 1.8 1.8 0 0 0 0-3.7zM20.4 13.6c0-3-1.6-5-4.2-5a3.6 3.6 0 0 0-3.2 1.7V8.8H10V20h3.1v-5.8c0-1.5.7-2.6 2.1-2.6s2.1 1 2.1 2.7V20h3.1z" },
    { label: "Share by email", href: `mailto:?subject=${t}&body=${u}`, d: "M3 6h18v12H3zM4 7l8 6 8-6", stroke: true },
  ];

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      window.prompt("Copy this link", url);
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-3">
      <span className="text-sm font-bold tracking-wide text-navy uppercase">Share</span>
      {links.map((l) => (
        <a key={l.label} href={l.href} target="_blank" rel="noopener noreferrer" aria-label={l.label} className={btn}>
          <Icon d={l.d} stroke={l.stroke} />
        </a>
      ))}
      <button type="button" onClick={copy} aria-label="Copy link" className={btn}>
        <Icon d={copied ? "M5 13l4 4L19 7" : "M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"} stroke />
      </button>
      <span role="status" className="text-sm font-semibold text-teal-dark">{copied ? "Link copied" : ""}</span>
    </div>
  );
}

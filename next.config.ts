import type { NextConfig } from "next";

/** Featured and in-article images are served by the WordPress site that feeds the blog. */
const wordpress = new URL(process.env.WORDPRESS_API_URL || "https://cms.authorscrew.com/wp-json/wp/v2");
const isLocalWordpress = ["localhost", "127.0.0.1"].includes(wordpress.hostname);

const nextConfig: NextConfig = {
  images: {
    formats: ["image/avif", "image/webp"],
    remotePatterns: [
      { protocol: wordpress.protocol === "http:" ? "http" : "https", hostname: wordpress.hostname, port: wordpress.port, pathname: "/wp-content/uploads/**" },
      { protocol: "https", hostname: "secure.gravatar.com", pathname: "/avatar/**" },
    ],
    // Only for development against a WordPress install on this computer.
    dangerouslyAllowLocalIP: isLocalWordpress,
  },
  // Bundled articles are read from disk when blog pages are refreshed on the server.
  outputFileTracingIncludes: {
    "/blog": ["./src/content/blog/**", "./public/images/blog/**"],
    "/blog/**": ["./src/content/blog/**", "./public/images/blog/**"],
    "/sitemap.xml": ["./src/content/blog/**"],
  },
  async redirects() {
    return [
      // Page 1 of every blog listing has a clean address.
      { source: "/blog/page/1", destination: "/blog", permanent: true },
      { source: "/blog/:kind(category|tag)/:slug/page/1", destination: "/blog/:kind/:slug", permanent: true },
      // The blog moved from /blogs to /blog.
      { source: "/blogs", destination: "/blog", permanent: true },
      { source: "/blogs/:slug*", destination: "/blog/:slug*", permanent: true },
      { source: "/book-cover-design-2", destination: "/book-cover-design-lp", permanent: true },
      {
        source: "/childrens-book-publishing-illustration",
        destination: "/childrens-book-publishing-illustration-lp",
        permanent: true,
      },
      { source: "/christian-book-publishing", destination: "/christian-book-publishing-lp", permanent: true },
    ];
  },
};

export default nextConfig;

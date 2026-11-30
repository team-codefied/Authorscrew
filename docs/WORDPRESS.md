# Headless WordPress blog

WordPress (`https://cms.authorscrew.com`) stores the articles. The Next.js website renders them at `/blog`.

## One-time setup

### 1. Vercel environment variables

Project, Settings, Environment Variables (Production and Preview), then redeploy.

| Key | Value | Type |
| --- | --- | --- |
| `WORDPRESS_API_URL` | `https://cms.authorscrew.com/wp-json/wp/v2` | Config |
| `WORDPRESS_WEBHOOK_SECRET` | A random string of 32 or more characters | Secret |
| `NEXT_PUBLIC_SITE_URL` | The public website address, for canonical links and the sitemap | Config |

Create a secret on your computer with:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

### 2. Install the plugin

1. WordPress admin, **Plugins, Add New, Upload Plugin**.
2. Choose `wordpress/authorscrew-headless.zip`, install and activate.
3. **Settings, AuthorScrew Headless**:
   - Website address: the address visitors use (the `.vercel.app` address until the domain is moved).
   - Webhook secret: the same value as `WORDPRESS_WEBHOOK_SECRET`.
4. Save, then press **Refresh website now**. "Last refresh" should say **Success**.
5. When the website blog is live, tick **Redirect them to the website** so search engines never index the CMS copy.

### 3. Recommended WordPress settings

- **Posts**: delete the sample "Hello world!" post.
- **Users, Profile**: set "Display name publicly as" to the writer's name (an author called "Admin" is shown as "Authors Crew"). The "Biographical Info" appears under articles.
- **Settings, Permalinks**: keep "Post name".
- **SEO plugin** (optional): install **Rank Math** or **Yoast SEO**. Without one, the website builds titles and descriptions from the post title, excerpt and featured image.
- **Scheduled posts**: WordPress only runs its scheduler when the CMS receives visits. In Hostinger hPanel, **Advanced, Cron Jobs**, add a job every 5 minutes:

  ```bash
  wget -q -O /dev/null "https://cms.authorscrew.com/wp-cron.php?doing_wp_cron"
  ```

## Publishing an article

1. Log in at `https://cms.authorscrew.com/wp-admin`.
2. **Posts, Add New Post**, and write in the block editor. Start section headings at **Heading 2** (the title is the Heading 1).
3. In the sidebar set a **Featured image** (about 1600 x 900), its **alt text**, **Categories**, **Tags** and an **Excerpt**.
4. Fill in the SEO title and description if an SEO plugin is installed.
5. **Publish**, or pick a future date and **Schedule**.

The article appears within seconds on `/blog`. No deployment is needed. Mark a post **Stick to the top of the blog** to make it the featured article.

## Webhook reference

The plugin calls the website when a post is published, scheduled, updated, trashed or deleted, and when categories, tags, authors or media change.

```
POST https://<website>/api/revalidate
x-webhook-secret: <WORDPRESS_WEBHOOK_SECRET>
```

Responses: `200` refreshed, `401` wrong secret, `503` the website has no secret configured (or it is shorter than 16 characters).

If the webhook ever fails, the website still refreshes by itself about every 5 minutes.

## How it behaves

- **Old articles**: the 15 articles in `src/content/blog` appear alongside WordPress posts. A WordPress post with the same slug replaces the old copy. Old `/blogs/...` links redirect permanently to `/blog/...`.
- **CMS outage**: cached pages keep being served. A page that was never cached shows a short "try again" message. Deployments still succeed.
- **Safety**: article HTML is sanitised. Scripts, inline event handlers and embeds other than YouTube, Vimeo, Spotify and SoundCloud are removed. To allow another provider, add its host in `src/lib/wordpress/html.ts`.
- **Blocks**: standard Gutenberg blocks are styled in `src/components/blog/wp-content.css`. Blocks from third-party plugins that need their own CSS or JavaScript will show as plain content.

## Files

| Path | Purpose |
| --- | --- |
| `src/lib/wordpress/` | API client, types, HTML cleaning |
| `src/lib/articles.ts` | Merges WordPress posts and old articles, SEO fallbacks |
| `src/components/blog/` | Listing, pagination, sharing, article body |
| `src/app/(site)/blog/` | Blog, article, category and tag routes, 404 and error pages |
| `src/app/api/revalidate/` | Secure refresh endpoint |
| `wordpress/` | The WordPress plugin and its zip |

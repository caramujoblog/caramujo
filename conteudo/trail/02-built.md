titulo: How Caramujo is built
slug: how-caramujo-is-built
tipo: texto
data: 2026-12-16T14:00:00Z
etiquetas: under the hood
---
Caramujo runs as a single program on Cloudflare Workers. The first thing it does with every request is look at the address: the main site, a blog on a subdomain, or a blog on someone's own domain. There is no server to patch and nothing running while no one is reading.

**Pages.** Blog pages are plain HTML built on the server, with the theme's CSS inlined. No JavaScript on any blog page. A post with a few paragraphs weighs under 4 KB compressed; the list of posts needs two font files of about 14 KB each, cached for a year. Pages are cached at the edge and the cache is thrown away when the writer publishes.

**Writing.** Posts are Markdown, rendered on the server with raw HTML turned off, so whatever a writer types as a tag shows up as text. Links in posts carry `rel="ugc nofollow"`. Before a post goes public, the domains it links to are checked against a public list of malware and phishing sites.

**Readers.** No cookies for readers and no third-party scripts. To count visits, the address of the visitor is mixed with a secret and turned into a code that changes every day, so the same person can be counted once a day without being followed from one day to the next. What is kept is the country, the kind of device and the site the reader came from.

**Feeds and formats.** Every blog has Atom and RSS feeds, a sitemap and a robots.txt that blocks AI crawlers by default. Each post page is marked up as an h-entry, and the post list as an h-feed, so IndieWeb readers can follow along.

**Leaving.** One click downloads a .zip with every post as a Markdown file, the images and the list of newsletter subscribers. Being able to leave easily was a rule from the first day.

**Data.** The database is Cloudflare D1, images live in Cloudflare's storage, emails go out through Resend and payments through Stripe.

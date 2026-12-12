import "dotenv/config";
import { articles as content } from "../client/src/lib/content";
import { createArticle, getPublishedArticleBySlug } from "../server/db";

let created = 0;

for (const item of content) {
  const existing = await getPublishedArticleBySlug(item.slug);
  if (existing) continue;
  await createArticle({
    slug: item.slug,
    title: item.title,
    excerpt: item.excerpt,
    body: item.body.join("\n\n"),
    category: item.category,
    coverImage: item.image,
    seoTitle: item.title,
    seoDescription: item.excerpt,
    status: "published",
    featured: item.featured ? 1 : 0,
    publishedAt: new Date(item.date),
  });
  created += 1;
}

console.log(`[seed] ensured ${content.length} sample articles (${created} created)`);
process.exit(0);

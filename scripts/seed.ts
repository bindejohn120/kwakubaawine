import "dotenv/config";
import { articles as content } from "../client/src/lib/content";
import { ENV } from "../server/_core/env";
import { hashPassword } from "../server/_core/password";
import { createArticle, getPublishedArticleBySlug, getUserByEmail, upsertUser } from "../server/db";

// --- Admin bootstrap -------------------------------------------------------
// Public self-registration has been removed from the app (login only). The
// administrator is therefore provisioned here from ADMIN_EMAIL / ADMIN_PASSWORD.
// Idempotent: creates the account if missing, and only ever escalates it to the
// admin role — it never lowers an existing admin or overwrites a live password.
if (ENV.adminEmail && ENV.adminPassword) {
  const existing = await getUserByEmail(ENV.adminEmail);
  if (!existing) {
    await upsertUser({
      openId: ENV.adminEmail,
      email: ENV.adminEmail,
      name: ENV.adminName || "Administrator",
      loginMethod: "password",
      passwordHash: hashPassword(ENV.adminPassword),
      role: "admin",
      lastSignedIn: new Date(),
    });
    console.log(`[seed] created admin account ${ENV.adminEmail}`);
  } else if (existing.role !== "admin") {
    await upsertUser({ openId: existing.openId, role: "admin" });
    console.log(`[seed] promoted existing account ${ENV.adminEmail} to admin`);
  } else {
    console.log(`[seed] admin account ${ENV.adminEmail} already present`);
  }
} else {
  console.log("[seed] ADMIN_EMAIL / ADMIN_PASSWORD not set \u2014 skipping admin bootstrap.");
}

// --- Sample articles -------------------------------------------------------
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

import { mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { createRequire } from "node:module";
import type {
  Article,
  ArticleStatus,
  ContactMessage,
  ContactStatus,
  InsertArticle,
  InsertContactMessage,
  InsertUser,
  Role,
  User,
} from "../drizzle/schema";

// Vite (used by vitest) strips the `node:` prefix and cannot resolve the
// `node:sqlite` builtin, so load it through Node's own loader instead of a
// static ESM import.
const { DatabaseSync } = createRequire(import.meta.url)("node:sqlite") as typeof import("node:sqlite");
type Database = InstanceType<typeof DatabaseSync>;

type Row = Record<string, unknown>;
export type UserWithSecret = User & { passwordHash: string | null };

const DB_FILE = process.env.DATABASE_FILE
  ? resolve(process.env.DATABASE_FILE)
  : resolve(process.cwd(), ".data", "app.db");

let _db: Database | null = null;

function migrate(db: Database): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      openId TEXT NOT NULL UNIQUE,
      name TEXT,
      email TEXT,
      loginMethod TEXT,
      passwordHash TEXT,
      role TEXT NOT NULL DEFAULT 'user',
      createdAt TEXT NOT NULL,
      updatedAt TEXT NOT NULL,
      lastSignedIn TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS articles (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      slug TEXT NOT NULL UNIQUE,
      title TEXT NOT NULL,
      excerpt TEXT NOT NULL,
      body TEXT NOT NULL,
      category TEXT NOT NULL,
      coverImage TEXT,
      seoTitle TEXT,
      seoDescription TEXT,
      status TEXT NOT NULL DEFAULT 'draft',
      featured INTEGER NOT NULL DEFAULT 0,
      publishedAt TEXT,
      scheduledFor TEXT,
      createdAt TEXT NOT NULL,
      updatedAt TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS article_likes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      articleId INTEGER NOT NULL,
      visitorKey TEXT NOT NULL,
      createdAt TEXT NOT NULL,
      UNIQUE (articleId, visitorKey)
    );

    CREATE TABLE IF NOT EXISTS contact_messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT NOT NULL,
      subject TEXT NOT NULL,
      message TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'new',
      createdAt TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS page_views (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      path TEXT NOT NULL,
      articleId INTEGER,
      visitorKey TEXT,
      referrer TEXT,
      createdAt TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_page_views_createdAt ON page_views (createdAt);
    CREATE INDEX IF NOT EXISTS idx_page_views_articleId ON page_views (articleId);
  `);
}

/** Open (once) and migrate the local SQLite database. */
export function getDb(): Database {
  if (_db) return _db;
  mkdirSync(dirname(DB_FILE), { recursive: true });
  const db = new DatabaseSync(DB_FILE);
  db.exec("PRAGMA journal_mode = WAL;");
  migrate(db);
  _db = db;
  return db;
}

export function getDatabaseFile(): string {
  return DB_FILE;
}

const iso = (value?: Date | null): string | null => (value ? value.toISOString() : null);
const asDate = (value: unknown): Date => new Date(String(value));
const asDateOrNull = (value: unknown): Date | null => (value == null ? null : new Date(String(value)));

function mapUser(row: Row): User {
  return {
    id: Number(row.id),
    openId: String(row.openId),
    name: (row.name as string) ?? null,
    email: (row.email as string) ?? null,
    loginMethod: (row.loginMethod as string) ?? null,
    role: (row.role as Role) ?? "user",
    createdAt: asDate(row.createdAt),
    updatedAt: asDate(row.updatedAt),
    lastSignedIn: asDate(row.lastSignedIn),
  };
}

function mapArticle(row: Row): Article {
  return {
    id: Number(row.id),
    slug: String(row.slug),
    title: String(row.title),
    excerpt: String(row.excerpt),
    body: String(row.body),
    category: String(row.category),
    coverImage: (row.coverImage as string) ?? null,
    seoTitle: (row.seoTitle as string) ?? null,
    seoDescription: (row.seoDescription as string) ?? null,
    status: (row.status as ArticleStatus) ?? "draft",
    featured: Number(row.featured ?? 0),
    publishedAt: asDateOrNull(row.publishedAt),
    scheduledFor: asDateOrNull(row.scheduledFor),
    createdAt: asDate(row.createdAt),
    updatedAt: asDate(row.updatedAt),
  };
}

function mapContactMessage(row: Row): ContactMessage {
  return {
    id: Number(row.id),
    name: String(row.name),
    email: String(row.email),
    subject: String(row.subject),
    message: String(row.message),
    status: (row.status as ContactStatus) ?? "new",
    createdAt: asDate(row.createdAt),
  };
}

// --- Users -----------------------------------------------------------------

export async function countUsers(): Promise<number> {
  const row = getDb().prepare("SELECT COUNT(*) AS c FROM users").get() as Row;
  return Number(row.c ?? 0);
}

export async function getUserByOpenId(openId: string): Promise<User | undefined> {
  const row = getDb().prepare("SELECT * FROM users WHERE openId = ? LIMIT 1").get(openId) as Row | undefined;
  return row ? mapUser(row) : undefined;
}

export async function getUserByEmail(email: string): Promise<UserWithSecret | undefined> {
  const row = getDb().prepare("SELECT * FROM users WHERE lower(email) = lower(?) LIMIT 1").get(email) as Row | undefined;
  if (!row) return undefined;
  return { ...mapUser(row), passwordHash: (row.passwordHash as string) ?? null };
}

export async function upsertUser(user: InsertUser): Promise<void> {
  if (!user.openId) throw new Error("User openId is required for upsert");
  const db = getDb();
  const now = new Date().toISOString();
  const existing = db.prepare("SELECT id FROM users WHERE openId = ? LIMIT 1").get(user.openId);

  if (existing) {
    const sets: string[] = [];
    const params: unknown[] = [];
    const assign = (col: string, value: unknown) => {
      sets.push(`${col} = ?`);
      params.push(value);
    };
    if (user.name !== undefined) assign("name", user.name ?? null);
    if (user.email !== undefined) assign("email", user.email ?? null);
    if (user.loginMethod !== undefined) assign("loginMethod", user.loginMethod ?? null);
    if (user.passwordHash !== undefined) assign("passwordHash", user.passwordHash ?? null);
    if (user.role !== undefined) assign("role", user.role);
    if (user.lastSignedIn !== undefined) assign("lastSignedIn", iso(user.lastSignedIn));
    assign("updatedAt", now);
    params.push(user.openId);
    db.prepare(`UPDATE users SET ${sets.join(", ")} WHERE openId = ?`).run(...(params as never[]));
    return;
  }

  db.prepare(
    `INSERT INTO users (openId, name, email, loginMethod, passwordHash, role, createdAt, updatedAt, lastSignedIn)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    user.openId,
    user.name ?? null,
    user.email ?? null,
    user.loginMethod ?? null,
    user.passwordHash ?? null,
    user.role ?? "user",
    now,
    now,
    iso(user.lastSignedIn) ?? now
  );
}

export async function createUser(input: {
  email: string;
  name?: string | null;
  passwordHash: string;
  role?: Role;
}): Promise<User> {
  const openId = input.email.trim().toLowerCase();
  await upsertUser({
    openId,
    email: input.email.trim(),
    name: input.name ?? null,
    loginMethod: "password",
    passwordHash: input.passwordHash,
    role: input.role ?? "user",
  });
  const created = await getUserByOpenId(openId);
  if (!created) throw new Error("Failed to create user");
  return created;
}

export async function touchLastSignedIn(openId: string): Promise<void> {
  const now = new Date().toISOString();
  getDb().prepare("UPDATE users SET lastSignedIn = ?, updatedAt = ? WHERE openId = ?").run(now, now, openId);
}

// --- Articles --------------------------------------------------------------

export async function listPublishedArticles(): Promise<Article[]> {
  const rows = getDb()
    .prepare("SELECT * FROM articles WHERE status = 'published' ORDER BY publishedAt DESC, createdAt DESC")
    .all() as Row[];
  return rows.map(mapArticle);
}

export async function getPublishedArticleBySlug(slug: string): Promise<Article | undefined> {
  const row = getDb()
    .prepare("SELECT * FROM articles WHERE slug = ? AND status = 'published' LIMIT 1")
    .get(slug) as Row | undefined;
  return row ? mapArticle(row) : undefined;
}

export async function createArticle(article: InsertArticle): Promise<number | undefined> {
  const now = new Date().toISOString();
  const result = getDb().prepare(
    `INSERT INTO articles (slug, title, excerpt, body, category, coverImage, seoTitle, seoDescription, status, featured, publishedAt, scheduledFor, createdAt, updatedAt)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    article.slug,
    article.title,
    article.excerpt,
    article.body,
    article.category,
    article.coverImage ?? null,
    article.seoTitle ?? null,
    article.seoDescription ?? null,
    article.status ?? "draft",
    article.featured ?? 0,
    iso(article.publishedAt),
    iso(article.scheduledFor),
    now,
    now
  );
  return Number(result.lastInsertRowid);
}

export async function listArticlesForAdmin(): Promise<Article[]> {
  const rows = getDb().prepare("SELECT * FROM articles ORDER BY updatedAt DESC").all() as Row[];
  return rows.map(mapArticle);
}

export async function updateArticle(id: number, values: Partial<InsertArticle>): Promise<{ id: number }> {
  const sets: string[] = [];
  const params: unknown[] = [];
  const assign = (col: string, value: unknown) => {
    sets.push(`${col} = ?`);
    params.push(value);
  };
  if (values.slug !== undefined) assign("slug", values.slug);
  if (values.title !== undefined) assign("title", values.title);
  if (values.excerpt !== undefined) assign("excerpt", values.excerpt);
  if (values.body !== undefined) assign("body", values.body);
  if (values.category !== undefined) assign("category", values.category);
  if (values.coverImage !== undefined) assign("coverImage", values.coverImage ?? null);
  if (values.seoTitle !== undefined) assign("seoTitle", values.seoTitle ?? null);
  if (values.seoDescription !== undefined) assign("seoDescription", values.seoDescription ?? null);
  if (values.status !== undefined) assign("status", values.status);
  if (values.featured !== undefined) assign("featured", values.featured);
  if (values.publishedAt !== undefined) assign("publishedAt", iso(values.publishedAt));
  if (values.scheduledFor !== undefined) assign("scheduledFor", iso(values.scheduledFor));
  assign("updatedAt", new Date().toISOString());
  params.push(id);
  getDb().prepare(`UPDATE articles SET ${sets.join(", ")} WHERE id = ?`).run(...(params as never[]));
  return { id };
}

export async function deleteArticle(id: number): Promise<{ id: number }> {
  getDb().prepare("DELETE FROM articles WHERE id = ?").run(id);
  return { id };
}

export async function toggleArticleLike(
  articleId: number,
  visitorKey: string
): Promise<{ liked: boolean; count: number }> {
  const db = getDb();
  const existing = db
    .prepare("SELECT id FROM article_likes WHERE articleId = ? AND visitorKey = ? LIMIT 1")
    .get(articleId, visitorKey);

  if (existing) {
    db.prepare("DELETE FROM article_likes WHERE articleId = ? AND visitorKey = ?").run(articleId, visitorKey);
  } else {
    db.prepare("INSERT INTO article_likes (articleId, visitorKey, createdAt) VALUES (?, ?, ?)").run(
      articleId,
      visitorKey,
      new Date().toISOString()
    );
  }

  const total = db.prepare("SELECT COUNT(*) AS c FROM article_likes WHERE articleId = ?").get(articleId) as Row;
  return { liked: !existing, count: Number(total.c ?? 0) };
}

export async function getArticleLikeCount(articleId: number): Promise<number> {
  const row = getDb().prepare("SELECT COUNT(*) AS c FROM article_likes WHERE articleId = ?").get(articleId) as Row;
  return Number(row.c ?? 0);
}

// --- Contact ---------------------------------------------------------------

export async function createContactMessage(message: InsertContactMessage): Promise<void> {
  getDb().prepare(
    "INSERT INTO contact_messages (name, email, subject, message, status, createdAt) VALUES (?, ?, ?, ?, ?, ?)"
  ).run(
    message.name,
    message.email,
    message.subject,
    message.message,
    message.status ?? "new",
    new Date().toISOString()
  );
}

export async function listContactMessages(): Promise<ContactMessage[]> {
  const rows = getDb().prepare("SELECT * FROM contact_messages ORDER BY createdAt DESC").all() as Row[];
  return rows.map(mapContactMessage);
}

// --- Analytics -------------------------------------------------------------

export type AnalyticsDailyPoint = { date: string; views: number; visitors: number };
export type AnalyticsTopPage = { path: string; views: number };
export type AnalyticsPostMetric = {
  articleId: number;
  slug: string;
  title: string;
  status: ArticleStatus;
  views: number;
  uniqueVisitors: number;
  likes: number;
  lastViewedAt: string | null;
};
export type SiteAnalytics = {
  totals: { views: number; visitors: number; today: number; last7: number; last30: number };
  daily: AnalyticsDailyPoint[];
  topPages: AnalyticsTopPage[];
  posts: AnalyticsPostMetric[];
  generatedAt: string;
};

export async function recordPageView(view: {
  path: string;
  articleId?: number | null;
  visitorKey?: string | null;
  referrer?: string | null;
}): Promise<void> {
  getDb()
    .prepare("INSERT INTO page_views (path, articleId, visitorKey, referrer, createdAt) VALUES (?, ?, ?, ?, ?)")
    .run(view.path, view.articleId ?? null, view.visitorKey ?? null, view.referrer ?? null, new Date().toISOString());
}

export async function getArticleIdBySlug(slug: string): Promise<number | undefined> {
  const row = getDb().prepare("SELECT id FROM articles WHERE slug = ? LIMIT 1").get(slug) as Row | undefined;
  return row ? Number(row.id) : undefined;
}

export async function getSiteAnalytics(): Promise<SiteAnalytics> {
  const db = getDb();
  const now = new Date();
  const startOfDay = new Date(now);
  startOfDay.setHours(0, 0, 0, 0);
  const daysAgo = (days: number) => {
    const date = new Date(now);
    date.setDate(date.getDate() - (days - 1));
    date.setHours(0, 0, 0, 0);
    return date.toISOString();
  };

  const count = (sql: string, ...params: unknown[]) =>
    Number((db.prepare(sql).get(...(params as never[])) as Row | undefined)?.c ?? 0);

  const totals = {
    views: count("SELECT COUNT(*) AS c FROM page_views"),
    visitors: count("SELECT COUNT(DISTINCT visitorKey) AS c FROM page_views WHERE visitorKey IS NOT NULL"),
    today: count("SELECT COUNT(*) AS c FROM page_views WHERE createdAt >= ?", startOfDay.toISOString()),
    last7: count("SELECT COUNT(*) AS c FROM page_views WHERE createdAt >= ?", daysAgo(7)),
    last30: count("SELECT COUNT(*) AS c FROM page_views WHERE createdAt >= ?", daysAgo(30)),
  };

  const dailyRows = db
    .prepare(
      "SELECT substr(createdAt, 1, 10) AS date, COUNT(*) AS views, COUNT(DISTINCT visitorKey) AS visitors FROM page_views WHERE createdAt >= ? GROUP BY date ORDER BY date"
    )
    .all(daysAgo(14)) as Row[];
  const daily: AnalyticsDailyPoint[] = dailyRows.map(row => ({
    date: String(row.date),
    views: Number(row.views),
    visitors: Number(row.visitors),
  }));

  const topRows = db
    .prepare("SELECT path, COUNT(*) AS views FROM page_views GROUP BY path ORDER BY views DESC LIMIT 8")
    .all() as Row[];
  const topPages: AnalyticsTopPage[] = topRows.map(row => ({ path: String(row.path), views: Number(row.views) }));

  const postRows = db
    .prepare(
      `SELECT a.id, a.slug, a.title, a.status,
        (SELECT COUNT(*) FROM page_views pv WHERE pv.articleId = a.id) AS views,
        (SELECT COUNT(DISTINCT pv.visitorKey) FROM page_views pv WHERE pv.articleId = a.id AND pv.visitorKey IS NOT NULL) AS uniqueVisitors,
        (SELECT COUNT(*) FROM article_likes al WHERE al.articleId = a.id) AS likes,
        (SELECT MAX(pv.createdAt) FROM page_views pv WHERE pv.articleId = a.id) AS lastViewedAt
      FROM articles a
      ORDER BY views DESC, a.updatedAt DESC`
    )
    .all() as Row[];
  const posts: AnalyticsPostMetric[] = postRows.map(row => ({
    articleId: Number(row.id),
    slug: String(row.slug),
    title: String(row.title),
    status: (row.status as ArticleStatus) ?? "draft",
    views: Number(row.views),
    uniqueVisitors: Number(row.uniqueVisitors),
    likes: Number(row.likes),
    lastViewedAt: row.lastViewedAt ? String(row.lastViewedAt) : null,
  }));

  return { totals, daily, topPages, posts, generatedAt: now.toISOString() };
}

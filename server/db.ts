import { mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { createRequire } from "node:module";
import pg from "pg";
import { ENV } from "./_core/env";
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
// static ESM import. SQLite is only the local dev fallback; production runs on
// Postgres (Supabase). Loading is deferred so the module never touches
// node:sqlite (unavailable on some serverless runtimes) when DATABASE_URL is set.
type SqliteModule = typeof import("node:sqlite");
type SqliteDatabase = InstanceType<SqliteModule["DatabaseSync"]>;

type Row = Record<string, unknown>;
export type UserWithSecret = User & { passwordHash: string | null };

const DB_FILE = process.env.DATABASE_FILE
  ? resolve(process.env.DATABASE_FILE)
  : resolve(process.cwd(), ".data", "app.db");

let _sqlite: SqliteDatabase | null = null;
let _pool: pg.Pool | null = null;

function migrate(db: SqliteDatabase): void {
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

/** Open (once) and migrate the local SQLite database (dev fallback only). */
function getSqlite(): SqliteDatabase {
  if (_sqlite) return _sqlite;
  const { DatabaseSync } = createRequire(import.meta.url)("node:sqlite") as SqliteModule;
  mkdirSync(dirname(DB_FILE), { recursive: true });
  const db = new DatabaseSync(DB_FILE);
  db.exec("PRAGMA journal_mode = WAL;");
  migrate(db);
  _sqlite = db;
  return db;
}

/** Lazily create the shared Postgres pool (Supabase) when DATABASE_URL is set. */
function getPool(): pg.Pool {
  if (_pool) return _pool;
  const isLocal = /(?:^|@)(localhost|127\.0\.0\.1)/.test(ENV.databaseUrl);
  _pool = new pg.Pool({
    connectionString: ENV.databaseUrl,
    ssl: isLocal ? undefined : { rejectUnauthorized: false },
    max: 5,
  });
  return _pool;
}

// Postgres folds unquoted identifiers to lowercase, so the camelCase columns
// used throughout this file must be double-quoted when running on Postgres.
const CAMEL_IDENTIFIERS =
  /\b(openId|loginMethod|passwordHash|createdAt|updatedAt|lastSignedIn|coverImage|seoTitle|seoDescription|publishedAt|scheduledFor|articleId|visitorKey|uniqueVisitors|lastViewedAt)\b/g;

/** Adapt our shared SQL for Postgres: quote camelCase names, `?` -> `$n`. */
function toPgSql(sql: string): string {
  const quoted = sql.replace(CAMEL_IDENTIFIERS, '"$1"');
  let index = 0;
  return quoted.replace(/\?/g, () => `$${++index}`);
}

/** Run a statement and return its rows (Postgres, or local SQLite fallback). */
async function run(sql: string, params: unknown[] = []): Promise<Row[]> {
  if (ENV.hasDatabaseUrl) {
    const result = await getPool().query(toPgSql(sql), params as never[]);
    return result.rows as Row[];
  }
  const statement = getSqlite().prepare(sql);
  if (/^\s*(select|with)/i.test(sql) || /\breturning\b/i.test(sql)) {
    return statement.all(...(params as never[])) as Row[];
  }
  statement.run(...(params as never[]));
  return [];
}

/** Run a statement and return the first row, if any. */
async function first(sql: string, params: unknown[] = []): Promise<Row | undefined> {
  const rows = await run(sql, params);
  return rows[0];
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
  const row = await first("SELECT COUNT(*) AS c FROM users");
  return Number(row?.c ?? 0);
}

export async function getUserByOpenId(openId: string): Promise<User | undefined> {
  const row = await first("SELECT * FROM users WHERE openId = ? LIMIT 1", [openId]);
  return row ? mapUser(row) : undefined;
}

export async function getUserByEmail(email: string): Promise<UserWithSecret | undefined> {
  const row = await first("SELECT * FROM users WHERE lower(email) = lower(?) LIMIT 1", [email]);
  if (!row) return undefined;
  return { ...mapUser(row), passwordHash: (row.passwordHash as string) ?? null };
}

/**
 * Look a user up by either their username (openId) or their email, case-insensitive.
 * Used by the login-only admin gate so the owner can sign in with whichever
 * identifier they were provisioned with. `openId` is the unique login handle.
 */
export async function getUserByLogin(identifier: string): Promise<UserWithSecret | undefined> {
  const key = identifier.trim().toLowerCase();
  const row = await first("SELECT * FROM users WHERE lower(openId) = ? OR lower(email) = ? LIMIT 1", [key, key]);
  if (!row) return undefined;
  return { ...mapUser(row), passwordHash: (row.passwordHash as string) ?? null };
}

export async function upsertUser(user: InsertUser): Promise<void> {
  if (!user.openId) throw new Error("User openId is required for upsert");
  const now = new Date().toISOString();
  const existing = await first("SELECT id FROM users WHERE openId = ? LIMIT 1", [user.openId]);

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
    await run(`UPDATE users SET ${sets.join(", ")} WHERE openId = ?`, params);
    return;
  }

  await run(
    `INSERT INTO users (openId, name, email, loginMethod, passwordHash, role, createdAt, updatedAt, lastSignedIn)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      user.openId,
      user.name ?? null,
      user.email ?? null,
      user.loginMethod ?? null,
      user.passwordHash ?? null,
      user.role ?? "user",
      now,
      now,
      iso(user.lastSignedIn) ?? now,
    ]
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
  await run("UPDATE users SET lastSignedIn = ?, updatedAt = ? WHERE openId = ?", [now, now, openId]);
}

// --- Articles --------------------------------------------------------------

export async function listPublishedArticles(): Promise<Article[]> {
  const rows = await run(
    "SELECT * FROM articles WHERE status = 'published' ORDER BY publishedAt DESC, createdAt DESC"
  );
  return rows.map(mapArticle);
}

export async function getPublishedArticleBySlug(slug: string): Promise<Article | undefined> {
  const row = await first("SELECT * FROM articles WHERE slug = ? AND status = 'published' LIMIT 1", [slug]);
  return row ? mapArticle(row) : undefined;
}

export async function createArticle(article: InsertArticle): Promise<number | undefined> {
  const now = new Date().toISOString();
  const rows = await run(
    `INSERT INTO articles (slug, title, excerpt, body, category, coverImage, seoTitle, seoDescription, status, featured, publishedAt, scheduledFor, createdAt, updatedAt)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) RETURNING id`,
    [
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
      now,
    ]
  );
  const id = rows[0]?.id;
  return id != null ? Number(id) : undefined;
}

export async function listArticlesForAdmin(): Promise<Article[]> {
  const rows = await run("SELECT * FROM articles ORDER BY updatedAt DESC");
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
  await run(`UPDATE articles SET ${sets.join(", ")} WHERE id = ?`, params);
  return { id };
}

export async function deleteArticle(id: number): Promise<{ id: number }> {
  await run("DELETE FROM articles WHERE id = ?", [id]);
  return { id };
}

export async function toggleArticleLike(
  articleId: number,
  visitorKey: string
): Promise<{ liked: boolean; count: number }> {
  const existing = await first("SELECT id FROM article_likes WHERE articleId = ? AND visitorKey = ? LIMIT 1", [
    articleId,
    visitorKey,
  ]);

  if (existing) {
    await run("DELETE FROM article_likes WHERE articleId = ? AND visitorKey = ?", [articleId, visitorKey]);
  } else {
    await run("INSERT INTO article_likes (articleId, visitorKey, createdAt) VALUES (?, ?, ?)", [
      articleId,
      visitorKey,
      new Date().toISOString(),
    ]);
  }

  const total = await first("SELECT COUNT(*) AS c FROM article_likes WHERE articleId = ?", [articleId]);
  return { liked: !existing, count: Number(total?.c ?? 0) };
}

export async function getArticleLikeCount(articleId: number): Promise<number> {
  const row = await first("SELECT COUNT(*) AS c FROM article_likes WHERE articleId = ?", [articleId]);
  return Number(row?.c ?? 0);
}

// --- Contact ---------------------------------------------------------------

export async function createContactMessage(message: InsertContactMessage): Promise<void> {
  await run(
    "INSERT INTO contact_messages (name, email, subject, message, status, createdAt) VALUES (?, ?, ?, ?, ?, ?)",
    [message.name, message.email, message.subject, message.message, message.status ?? "new", new Date().toISOString()]
  );
}

export async function listContactMessages(): Promise<ContactMessage[]> {
  const rows = await run("SELECT * FROM contact_messages ORDER BY createdAt DESC");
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
  await run("INSERT INTO page_views (path, articleId, visitorKey, referrer, createdAt) VALUES (?, ?, ?, ?, ?)", [
    view.path,
    view.articleId ?? null,
    view.visitorKey ?? null,
    view.referrer ?? null,
    new Date().toISOString(),
  ]);
}

export async function getArticleIdBySlug(slug: string): Promise<number | undefined> {
  const row = await first("SELECT id FROM articles WHERE slug = ? LIMIT 1", [slug]);
  return row ? Number(row.id) : undefined;
}

export async function getSiteAnalytics(): Promise<SiteAnalytics> {
  const now = new Date();
  const startOfDay = new Date(now);
  startOfDay.setHours(0, 0, 0, 0);
  const daysAgo = (days: number) => {
    const date = new Date(now);
    date.setDate(date.getDate() - (days - 1));
    date.setHours(0, 0, 0, 0);
    return date.toISOString();
  };

  const count = async (sql: string, ...params: unknown[]) => Number((await first(sql, params))?.c ?? 0);

  const totals = {
    views: await count("SELECT COUNT(*) AS c FROM page_views"),
    visitors: await count("SELECT COUNT(DISTINCT visitorKey) AS c FROM page_views WHERE visitorKey IS NOT NULL"),
    today: await count("SELECT COUNT(*) AS c FROM page_views WHERE createdAt >= ?", startOfDay.toISOString()),
    last7: await count("SELECT COUNT(*) AS c FROM page_views WHERE createdAt >= ?", daysAgo(7)),
    last30: await count("SELECT COUNT(*) AS c FROM page_views WHERE createdAt >= ?", daysAgo(30)),
  };

  const dailyRows = await run("SELECT createdAt, visitorKey FROM page_views WHERE createdAt >= ?", [daysAgo(14)]);
  const dailyBuckets = new Map<string, { views: number; visitors: Set<string> }>();
  for (const row of dailyRows) {
    const date = new Date(String(row.createdAt)).toISOString().slice(0, 10);
    const bucket = dailyBuckets.get(date) ?? { views: 0, visitors: new Set<string>() };
    bucket.views += 1;
    if (row.visitorKey != null) bucket.visitors.add(String(row.visitorKey));
    dailyBuckets.set(date, bucket);
  }
  const daily: AnalyticsDailyPoint[] = [...dailyBuckets.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, bucket]) => ({ date, views: bucket.views, visitors: bucket.visitors.size }));

  const topRows = await run("SELECT path, COUNT(*) AS views FROM page_views GROUP BY path ORDER BY views DESC LIMIT 8");
  const topPages: AnalyticsTopPage[] = topRows.map(row => ({ path: String(row.path), views: Number(row.views) }));

  const postRows = await run(
    `SELECT a.id, a.slug, a.title, a.status,
      (SELECT COUNT(*) FROM page_views pv WHERE pv.articleId = a.id) AS views,
      (SELECT COUNT(DISTINCT pv.visitorKey) FROM page_views pv WHERE pv.articleId = a.id AND pv.visitorKey IS NOT NULL) AS uniqueVisitors,
      (SELECT COUNT(*) FROM article_likes al WHERE al.articleId = a.id) AS likes,
      (SELECT MAX(pv.createdAt) FROM page_views pv WHERE pv.articleId = a.id) AS lastViewedAt
    FROM articles a
    ORDER BY views DESC, a.updatedAt DESC`
  );
  const posts: AnalyticsPostMetric[] = postRows.map(row => ({
    articleId: Number(row.id),
    slug: String(row.slug),
    title: String(row.title),
    status: (row.status as ArticleStatus) ?? "draft",
    views: Number(row.views),
    uniqueVisitors: Number(row.uniqueVisitors),
    likes: Number(row.likes),
    lastViewedAt: row.lastViewedAt ? new Date(String(row.lastViewedAt)).toISOString() : null,
  }));

  return { totals, daily, topPages, posts, generatedAt: now.toISOString() };
}

-- Kwakubaawine schema for Supabase (Postgres).
-- camelCase column names are quoted to match the application's existing SQL.

CREATE TABLE IF NOT EXISTS "users" (
  "id" serial PRIMARY KEY,
  "openId" text NOT NULL UNIQUE,
  "name" text,
  "email" varchar(320),
  "loginMethod" varchar(64),
  "passwordHash" text,
  "role" text NOT NULL DEFAULT 'user',
  "createdAt" timestamptz NOT NULL DEFAULT now(),
  "updatedAt" timestamptz NOT NULL DEFAULT now(),
  "lastSignedIn" timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS "articles" (
  "id" serial PRIMARY KEY,
  "slug" varchar(180) NOT NULL UNIQUE,
  "title" varchar(300) NOT NULL,
  "excerpt" text NOT NULL,
  "body" text NOT NULL,
  "category" varchar(120) NOT NULL,
  "coverImage" varchar(1000),
  "seoTitle" varchar(300),
  "seoDescription" text,
  "status" text NOT NULL DEFAULT 'draft',
  "featured" integer NOT NULL DEFAULT 0,
  "publishedAt" timestamptz,
  "scheduledFor" timestamptz,
  "createdAt" timestamptz NOT NULL DEFAULT now(),
  "updatedAt" timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS "article_likes" (
  "id" serial PRIMARY KEY,
  "articleId" integer NOT NULL,
  "visitorKey" varchar(128) NOT NULL,
  "createdAt" timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT "article_likes_visitor_article_unique" UNIQUE ("articleId", "visitorKey")
);

CREATE TABLE IF NOT EXISTS "contact_messages" (
  "id" serial PRIMARY KEY,
  "name" varchar(160) NOT NULL,
  "email" varchar(320) NOT NULL,
  "subject" varchar(240) NOT NULL,
  "message" text NOT NULL,
  "status" text NOT NULL DEFAULT 'new',
  "createdAt" timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS "page_views" (
  "id" serial PRIMARY KEY,
  "path" text NOT NULL,
  "articleId" integer,
  "visitorKey" varchar(128),
  "referrer" text,
  "createdAt" timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS "idx_page_views_createdAt" ON "page_views" ("createdAt");
CREATE INDEX IF NOT EXISTS "idx_page_views_articleId" ON "page_views" ("articleId");
CREATE INDEX IF NOT EXISTS "idx_articles_status" ON "articles" ("status");

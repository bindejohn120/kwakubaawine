// Local data model for the standalone app.
// These are plain TypeScript types — persistence is handled by `server/db.ts`
// using the built-in `node:sqlite` driver, so there is no ORM runtime here.

export type Role = "user" | "admin";
export type ArticleStatus = "draft" | "published" | "scheduled";
export type ContactStatus = "new" | "read" | "archived";

export type User = {
  id: number;
  openId: string;
  name: string | null;
  email: string | null;
  loginMethod: string | null;
  role: Role;
  createdAt: Date;
  updatedAt: Date;
  lastSignedIn: Date;
};

export type InsertUser = {
  openId: string;
  name?: string | null;
  email?: string | null;
  loginMethod?: string | null;
  role?: Role;
  passwordHash?: string | null;
  lastSignedIn?: Date;
};

export type Article = {
  id: number;
  slug: string;
  title: string;
  excerpt: string;
  body: string;
  category: string;
  coverImage: string | null;
  seoTitle: string | null;
  seoDescription: string | null;
  status: ArticleStatus;
  featured: number;
  publishedAt: Date | null;
  scheduledFor: Date | null;
  createdAt: Date;
  updatedAt: Date;
};

export type InsertArticle = {
  slug: string;
  title: string;
  excerpt: string;
  body: string;
  category: string;
  coverImage?: string | null;
  seoTitle?: string | null;
  seoDescription?: string | null;
  status?: ArticleStatus;
  featured?: number;
  publishedAt?: Date;
  scheduledFor?: Date;
};

export type ContactMessage = {
  id: number;
  name: string;
  email: string;
  subject: string;
  message: string;
  status: ContactStatus;
  createdAt: Date;
};

export type InsertContactMessage = {
  name: string;
  email: string;
  subject: string;
  message: string;
  status?: ContactStatus;
};

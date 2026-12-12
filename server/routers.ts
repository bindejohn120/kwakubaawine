import { TRPCError } from "@trpc/server";
import { z } from "zod";
import { COOKIE_NAME, ONE_YEAR_MS } from "../shared/const";
import { ENV } from "./_core/env";
import { getSessionCookieOptions } from "./_core/cookies";
import { hashPassword, verifyPassword } from "./_core/password";
import { sdk } from "./_core/sdk";
import { systemRouter } from "./_core/systemRouter";
import { adminProcedure, publicProcedure, router } from "./_core/trpc";
import {
  countUsers,
  createArticle,
  createContactMessage,
  createUser,
  deleteArticle,
  getArticleIdBySlug,
  getArticleLikeCount,
  getPublishedArticleBySlug,
  getSiteAnalytics,
  getUserByEmail,
  listArticlesForAdmin,
  listPublishedArticles,
  recordPageView,
  toggleArticleLike,
  updateArticle,
} from "./db";
import { storagePutPublic } from "./storage";

const emailSchema = z.string().trim().toLowerCase().email().max(320);
const passwordSchema = z.string().min(8, "Password must be at least 8 characters.").max(200);

export const appRouter = router({
  system: systemRouter,
  auth: router({
    me: publicProcedure.query(opts => opts.ctx.user),
    signup: publicProcedure
      .input(z.object({ email: emailSchema, password: passwordSchema, name: z.string().trim().max(160).optional() }))
      .mutation(async ({ input, ctx }) => {
        const existing = await getUserByEmail(input.email);
        if (existing) {
          throw new TRPCError({ code: "CONFLICT", message: "An account with that email already exists." });
        }
        const isFirstUser = (await countUsers()) === 0;
        const isOwner = ENV.ownerEmail.length > 0 && input.email === ENV.ownerEmail;
        const user = await createUser({
          email: input.email,
          name: input.name ?? null,
          passwordHash: hashPassword(input.password),
          role: isFirstUser || isOwner ? "admin" : "user",
        });
        const token = await sdk.createSessionToken(user.openId, { name: user.name ?? "", expiresInMs: ONE_YEAR_MS });
        ctx.res.cookie(COOKIE_NAME, token, { ...getSessionCookieOptions(ctx.req), maxAge: ONE_YEAR_MS });
        return user;
      }),
    login: publicProcedure
      .input(z.object({ email: emailSchema, password: z.string().min(1).max(200) }))
      .mutation(async ({ input, ctx }) => {
        const user = await getUserByEmail(input.email);
        if (!user || !verifyPassword(input.password, user.passwordHash)) {
          throw new TRPCError({ code: "UNAUTHORIZED", message: "Invalid email or password." });
        }
        const token = await sdk.createSessionToken(user.openId, { name: user.name ?? "", expiresInMs: ONE_YEAR_MS });
        ctx.res.cookie(COOKIE_NAME, token, { ...getSessionCookieOptions(ctx.req), maxAge: ONE_YEAR_MS });
        const { passwordHash: _passwordHash, ...safeUser } = user;
        return safeUser;
      }),
    logout: publicProcedure.mutation(({ ctx }) => {
      ctx.res.clearCookie(COOKIE_NAME, { ...getSessionCookieOptions(ctx.req), maxAge: -1 });
      return { success: true } as const;
    }),
  }),
  articles: router({
    list: publicProcedure.query(() => listPublishedArticles()),
    bySlug: publicProcedure.input(z.object({ slug: z.string().min(1).max(180) })).query(({ input }) => getPublishedArticleBySlug(input.slug)),
    likeCount: publicProcedure.input(z.object({ articleId: z.number().int().positive() })).query(({ input }) => getArticleLikeCount(input.articleId)),
    toggleLike: publicProcedure.input(z.object({ articleId: z.number().int().positive(), visitorKey: z.string().min(16).max(128) })).mutation(({ input }) => toggleArticleLike(input.articleId, input.visitorKey)),
  }),
  contact: router({
    submit: publicProcedure.input(z.object({ name: z.string().trim().min(2).max(160), email: z.string().email().max(320), subject: z.string().trim().min(2).max(240), message: z.string().trim().min(10).max(10000) })).mutation(({ input }) => createContactMessage({ ...input, status: "new" })),
  }),
  analytics: router({
    track: publicProcedure
      .input(z.object({
        path: z.string().trim().min(1).max(300),
        slug: z.string().trim().max(180).optional(),
        visitorKey: z.string().trim().min(8).max(128).optional(),
        referrer: z.string().trim().max(500).optional(),
      }))
      .mutation(async ({ input }) => {
        const articleId = input.slug ? await getArticleIdBySlug(input.slug) : undefined;
        await recordPageView({
          path: input.path,
          articleId: articleId ?? null,
          visitorKey: input.visitorKey ?? null,
          referrer: input.referrer ?? null,
        });
        return { ok: true } as const;
      }),
  }),
  admin: router({
    listArticles: adminProcedure.query(() => listArticlesForAdmin()),
    analytics: adminProcedure.query(() => getSiteAnalytics()),
    uploadArticleImage: adminProcedure.input(z.object({
      filename: z.string().trim().min(1).max(180),
      mimeType: z.enum(["image/jpeg", "image/png", "image/webp", "image/gif"]),
      data: z.string().regex(/^[A-Za-z0-9+/]+={0,2}$/).max(11_200_000),
    })).mutation(async ({ input }) => {
      const extension = input.filename.toLowerCase().match(/\.(jpe?g|png|webp|gif)$/)?.[1] || input.mimeType.split("/")[1];
      const safeName = input.filename.replace(/[^a-z0-9-]+/gi, "-").replace(/^-+|-+$/g, "").slice(0, 80) || "article-image";
      const buffer = Buffer.from(input.data, "base64");
      if (buffer.length > 8 * 1024 * 1024) throw new Error("Images must be 8 MB or smaller.");
      return storagePutPublic(`article-images/${safeName}.${extension}`, buffer, input.mimeType);
    }),
    createArticle: adminProcedure.input(z.object({ slug: z.string().regex(/^[a-z0-9-]+$/).max(180), title: z.string().min(3).max(300), excerpt: z.string().min(10), body: z.string().min(10), category: z.string().min(2).max(120), coverImage: z.string().min(1).refine(value => value.startsWith("/") || /^https?:\/\//.test(value)).optional(), status: z.enum(["draft", "published", "scheduled"]), featured: z.boolean().default(false), scheduledFor: z.date().optional() })).mutation(({ input }) => createArticle({ ...input, featured: input.featured ? 1 : 0, publishedAt: input.status === "published" ? new Date() : undefined })),
    updateArticle: adminProcedure.input(z.object({ id: z.number().int().positive(), slug: z.string().regex(/^[a-z0-9-]+$/).max(180), title: z.string().min(3).max(300), excerpt: z.string().min(10), body: z.string().min(10), category: z.string().min(2).max(120), coverImage: z.string().min(1).refine(value => value.startsWith("/") || /^https?:\/\//.test(value)).optional(), status: z.enum(["draft", "published", "scheduled"]), featured: z.boolean().default(false), scheduledFor: z.date().optional() })).mutation(({ input }) => updateArticle(input.id, { slug: input.slug, title: input.title, excerpt: input.excerpt, body: input.body, category: input.category, coverImage: input.coverImage, status: input.status, featured: input.featured ? 1 : 0, publishedAt: input.status === "published" ? new Date() : undefined, scheduledFor: input.scheduledFor })),
    deleteArticle: adminProcedure.input(z.object({ id: z.number().int().positive() })).mutation(({ input }) => deleteArticle(input.id)),
  }),
});

export type AppRouter = typeof appRouter;

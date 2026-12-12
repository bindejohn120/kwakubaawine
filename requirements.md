# Kwakubaawine — Product Requirements

## Product
Premium personal legacy blog and public influence website for a retired Ghanaian security intelligence professional. It must communicate experience, discipline, intelligence and professionalism without exaggerating credentials.

## Public pages
- Home with hero introduction, featured article, latest publications, popular articles, philosophy/legacy section and footer.
- About with editable biography sections and explicit placeholders until the owner supplies verified claims.
- Articles with search, category filters, editorial cards and SEO-friendly slugs.
- Single article with cover image, metadata, body typography, like-only reaction, sharing links, related articles and previous/next navigation.
- Contact with name, email, subject and message fields plus WhatsApp/Facebook contact routes.

## Editorial rules
- Do not invent military, intelligence, government or security-service credentials, ranks, awards or employment history.
- Include a clear editorial disclaimer against publishing confidential, classified, operational or sensitive security information.
- Like functionality only: no dislikes, downvotes or negative reactions.

## Admin / data direction
The target product needs a protected admin dashboard with article CRUD, drafts, scheduling, image uploads, categories, SEO metadata, featured article selection, profile/contact settings and statistics. Persistent storage should be relational and server-backed; frontend local state is not the production database.

## Quality bar
Mobile-first, fast, accessible, editorially polished, SEO-friendly and maintainable. Use a green-led Ghanaian palette with forest green, leaf green, warm sand, ivory and restrained gold accents. The primary identity is Kwakubaawine, rooted in the Upper West Region of Ghana. Avoid generic blog-template styling, excessive gradients and noisy animation.

## Current milestone
The public visual system, navigable routes, typed editorial fixtures, persistent Drizzle schema and protected tRPC procedure boundary are in place. Sample essays are seeded for review; verified biography data, owner OAuth admission and the protected admin workspace now supports creating, editing and deleting posts, including drag-and-drop cover image uploads; verified biography details, owner photo and final contact links remain owner-supplied.

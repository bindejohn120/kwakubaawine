# Kwakubaawine — Architecture & Design

## Chosen direction

- **Quiet authority / editorial statesman (0.06):** A restrained magazine-like system with forest-green fields, ivory paper, sage accents and gold rules and large typographic moments.
- **Contemporary civic journal (0.04):** A brighter newspaper-inspired layout with modular cards and civic blue accents.
- **Darkroom intelligence brief (0.03):** A darker, more cinematic interface with archival textures and intelligence-report cues.

**Chosen style:** Quiet authority / editorial statesman.

## Design movement
Contemporary editorial publishing shaped by premium magazines, long-form journalism, and the visual language of public institutions.

## Core principles
1. **Authority through restraint:** no ornamental noise; hierarchy comes from type, spacing and rules.
2. **Human before institutional:** every page makes room for a reflective personal voice.
3. **Editorial clarity:** cards, metadata, reading time and category labels help readers choose what to read.
4. **Mobile-first dignity:** the experience stays calm and legible on small screens.

## Color philosophy
Forest green carries trust, rootedness and public responsibility. Warm ivory keeps long-form reading humane and tactile. Charcoal provides quiet contrast, while muted gold is reserved for provenance, section markers and important actions.

## Layout paradigm
A tall editorial canvas with an asymmetrical lead story, a narrow reading rail, and generous left alignment. Instead of a dense dashboard grid, the interface uses full-width bands and a few decisive cards.

## Signature elements
- A slim gold vertical rule used beside section labels and pull quotes.
- A navy masthead with a small “Personal archive / Ghana” eyebrow.
- Numbered publication markers that feel like a collected journal rather than a feed.

## Interaction philosophy
Interactions feel like turning pages: links are clear, hover states are quiet, and the like button uses a warm gold confirmation rather than a noisy burst. Search and filters stay visible but secondary to the writing.

## Animation
Use short, low-distance transitions: cards lift 2px, labels fade in, and the like icon scales once on activation. Avoid perpetual movement and parallax.

## Typography system
- Display and body: **Inter**, 400–800 with a disciplined weight hierarchy.
- Navigation, metadata and long-form reading use the same Inter family for a unified premium system.
- Eyebrows: Inter, uppercase, 0.14em tracking.

## Brand essence
**A considered public archive for a Ghanaian professional voice — built for readers who value experience, clarity and service.**

Personality: **measured, thoughtful, credible**.

## Brand voice
Headlines should sound assured and specific. CTAs should feel invitational, never salesy.

Examples:
- “Ideas shaped by service. Shared for the public good.”
- “Read the perspective behind the headline.”

## Wordmark & logo
A compact LV monogram built from two offset vertical strokes: one navy, one gold. The mark suggests a voice carried forward through time without resembling a generic shield or crest.

## Signature brand color
**Forest Green — #0D3B2E**, supported by leaf green, warm sand and Archive Gold #C8A76B. Used sparingly enough to remain ownable.

## Frontend architecture
React + TypeScript + Wouter routes in `client/src`. Public content is presently represented by typed local fixtures to make the design and interaction reviewable without inventing the owner's biography. The data layer is intentionally isolated in `client/src/lib/content.ts` so it can be replaced by tRPC/Drizzle procedures during the backend milestone without changing the UI composition.

The owner photograph and verified biography are deliberately represented as editable placeholders. No security-service credentials, ranks, awards, or employment claims are invented.

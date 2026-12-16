import { useEffect, useMemo, useRef, useState } from "react";
import { Link, Route, Switch, useLocation } from "wouter";
import { ArrowUpRight, Check, ChevronLeft, ChevronRight, Heart, Menu, Search, Share2, ShieldCheck, X } from "lucide-react";
import { articles, author, careerTimeline, currentAge, getArticle, type Article } from "./lib/content";
import { trpc } from "./lib/trpc";
import AdminWorkspace from "./AdminWorkspace";
import "./index.css";

// Live database rows mapped into the display shape the public pages render.
type DbArticle = { id: number; slug: string; title: string; excerpt: string; body: string; category: string; coverImage: string | null; featured: number; publishedAt: Date | string | null };

const ACCENTS = ["amber", "blue", "green", "plum"];
const FALLBACK_IMAGE = "/heritage/wa-na-palace.jpg";

function accentFor(slug: string) { let hash = 0; for (let i = 0; i < slug.length; i += 1) hash = (hash * 31 + slug.charCodeAt(i)) >>> 0; return ACCENTS[hash % ACCENTS.length]; }

function formatDate(value: DbArticle["publishedAt"]) { if (!value) return ""; const date = value instanceof Date ? value : new Date(value); return Number.isNaN(date.getTime()) ? "" : date.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" }); }

function toDisplayArticle(row: DbArticle): Article { const paragraphs = row.body.split(/\n{2,}/).map(part => part.trim()).filter(Boolean); const words = row.body.trim().split(/\s+/).filter(Boolean).length; return { slug: row.slug, title: row.title, excerpt: row.excerpt, category: row.category, date: formatDate(row.publishedAt), readTime: `${Math.max(1, Math.round(words / 200))} min read`, image: row.coverImage || FALLBACK_IMAGE, accent: accentFor(row.slug), featured: row.featured === 1, body: paragraphs.length > 0 ? paragraphs : [row.body] }; }

// Reads published posts from the database; falls back to the bundled samples until the first post is live.
function useSiteArticles() { const query = trpc.articles.list.useQuery(); const live = useMemo(() => (query.data ?? []).map(toDisplayArticle), [query.data]); return { items: live.length > 0 ? live : articles }; }

// Stable per-browser identifier so analytics can tell repeat visitors apart.
function getVisitorKey() { const stored = localStorage.getItem("visitor-key"); if (stored) return stored; const created = crypto.randomUUID(); localStorage.setItem("visitor-key", created); return created; }

// Records one page view per route change (article pages also attribute to the post).
function usePageView(path: string) {
  const utils = trpc.useUtils();
  const lastPath = useRef("");
  useEffect(() => {
    if (path.startsWith("/admin") || lastPath.current === path) return;
    lastPath.current = path;
    const slug = path.startsWith("/articles/") ? path.slice("/articles/".length) : "";
    utils.client.analytics.track
      .mutate({ path: path.slice(0, 300), slug: slug || undefined, visitorKey: getVisitorKey(), referrer: (document.referrer || undefined)?.slice(0, 500) })
      .catch(() => {});
  }, [path, utils]);
}

function Header() {
  const [open, setOpen] = useState(false);
  const [location] = useLocation();
  // Accessibility: close the mobile menu on Escape and whenever the route changes,
  // so keyboard/screen-reader users are never stranded behind an open drawer and
  // the panel never lingers over a newly navigated page.
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") setOpen(false); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);
  useEffect(() => { setOpen(false); }, [location]);
  return <><a className="skip-link" href="#main">Skip to content</a><header className="site-header"><div className="container header-inner">
    <Link href="/" className="brand" onClick={() => setOpen(false)}><span className="brand-mark">KW</span><span><strong>Kwakubaawine</strong><small>Personal archive · Upper West, Ghana</small></span></Link>
    <button className="mobile-menu" aria-label="Toggle menu" aria-expanded={open} aria-controls="primary-nav" onClick={() => setOpen(!open)}>{open ? <X size={20} /> : <Menu size={20} />}</button>
    <nav id="primary-nav" className={open ? "nav open" : "nav"}>
      <Link className={location === "/" ? "active" : ""} href="/" onClick={() => setOpen(false)}>Home</Link>
      <Link className={location === "/about" ? "active" : ""} href="/about" onClick={() => setOpen(false)}>About</Link>
      <Link className={location.startsWith("/articles") ? "active" : ""} href="/articles" onClick={() => setOpen(false)}>Articles</Link>
      <Link className={location === "/contact" ? "active" : ""} href="/contact" onClick={() => setOpen(false)}>Contact</Link>
      <Link className="nav-cta" href="/articles">Explore the archive <ArrowUpRight size={15} /></Link>
    </nav>
  </div></header></>;
}

function Footer() { return <footer className="footer"><div className="container footer-grid"><div><div className="brand footer-brand"><span className="brand-mark">KW</span><span><strong>Kwakubaawine</strong><small>Personal archive · Upper West, Ghana</small></span></div><p className="footer-copy">Ideas shaped by service. Shared for the public good.</p></div><div><p className="eyebrow">Explore</p><Link href="/about">About the author</Link><Link href="/articles">All articles</Link><Link href="/contact">Get in touch</Link></div><div><p className="eyebrow">Follow the conversation</p><a href="https://wa.me/233000000000" target="_blank">WhatsApp</a><a href="https://facebook.com" target="_blank">Facebook</a><a href="mailto:hello@kwakubaawine.example">Email</a></div></div><div className="container footer-bottom"><span>© 2026 Kwakubaawine</span></div></footer>; }

function Eyebrow({ children }: { children: React.ReactNode }) { return <p className="eyebrow"><span className="eyebrow-line" />{children}</p>; }

function ArticleCard({ article, featured = false }: { article: Article; featured?: boolean }) { return <Link href={`/articles/${article.slug}`} className={featured ? "article-card featured-card" : "article-card"}><div className={`article-image ${article.accent}`} style={{ backgroundImage: `url(${article.image})` }}><span>{article.category}</span></div><div className="article-card-content"><p className="article-meta">{article.date} <span>·</span> {article.readTime}</p><h3>{article.title}</h3><p>{article.excerpt}</p><span className="read-link">Read essay <ArrowUpRight size={15} /></span></div></Link>; }

function Home() { const { items } = useSiteArticles(); const featured = items.find(article => article.featured) ?? items[0]; const latest = items.filter(article => article.slug !== featured?.slug).slice(0, 3); return <><Header /><main id="main">
  {/* The owner's own photograph, supplied as an 833 KB PNG and re-encoded to a 120 KB
     JPEG at quality 85 (`/heritage/owner-portrait.jpg`). The portrait is the largest
     thing a first-time reader downloads, and most of this audience is on mobile data.
     Both frames are 4:5, so a landscape photo is cropped at the sides and he stays
     centred; the previous placeholder portrait is no longer shipped. */}
  <section className="hero"><div className="container hero-grid"><div className="hero-copy"><Eyebrow>Personal archive · Upper West, Ghana</Eyebrow><h1>A life of service. <em>A legacy for the public good.</em></h1><p className="hero-lede">The personal archive of Kwaku Baawine — reflections on leadership, national development, public responsibility and the lessons that become clearer with time, written by a career public servant.</p><div className="hero-actions"><Link className="button button-dark" href="/articles">Explore articles <ArrowUpRight size={17} /></Link><Link className="text-link" href="/about">Read the story <ArrowUpRight size={15} /></Link></div></div><div className="portrait-card"><div className="portrait-frame"><img src="/heritage/owner-portrait.jpg" alt="Portrait of Kwaku Baawine" /></div><div className="portrait-caption"><span>01 / 04</span><span>Kwaku Baawine · born Accra, 1948</span></div></div></div></section>
  <section className="intro-band"><div className="container intro-grid"><div><Eyebrow>A note from the archive</Eyebrow></div><p>“The most useful experience is the kind that is made available to others — carefully, honestly and with a sense of responsibility.”</p></div></section>
  <section className="section"><div className="container"><div className="section-heading"><div><Eyebrow>Featured essay</Eyebrow><h2>Perspective for the present moment.</h2></div><Link className="text-link" href="/articles">View all articles <ArrowUpRight size={15} /></Link></div>{featured && <ArticleCard article={featured} featured />}</div></section>
  <section className="section section-paper"><div className="container"><div className="section-heading"><div><Eyebrow>Latest publications</Eyebrow><h2>Notes worth sitting with.</h2></div></div><div className="article-grid">{latest.map(article => <ArticleCard key={article.slug} article={article} />)}</div></div></section>
  <section className="legacy-section"><div className="container legacy-grid"><div><Eyebrow>The philosophy</Eyebrow><h2>Influence is not volume. It is <em>consequence.</em></h2></div><div><p>Legacy is built in the quality of our attention: to people, to institutions and to the choices that shape a nation over time.</p><Link className="button button-light" href="/about">Discover the story <ArrowUpRight size={17} /></Link></div></div></section>
</main><Footer /></>; }

/* Biography page, built from the owner-supplied career record in lib/content.ts.
   Three deliberate choices: (1) the vitals panel derives the age from `bornAt`
   rather than hard-coding it, so the page cannot quietly report a stale number
   after each 23 August; (2) the "Content awaiting verification" notice is gone —
   the facts are now supplied by the subject himself — replaced by an editorial
   note stating what the record deliberately omits, since several of these
   appointments are not the kind that publish their files; (3) the three reflective
   sections describe the shape of the career rather than claiming individual
   achievements, so nothing here asserts a fact the supplied record does not carry. */
function About() {
  const vitals = [
    { label: "Born", value: `23 August 1948 · ${author.birthPlace}` },
    { label: "Age", value: `${currentAge(author.bornAt)} years` },
    { label: "Hometown", value: author.hometown },
    { label: "Children", value: "Four" },
  ];

  return <>
    <Header />
    <main id="main">
      <section className="page-hero"><div className="container narrow"><Eyebrow>About the author</Eyebrow><h1>Kwaku Baawine — <em>nearly four decades in public service.</em></h1><p>{author.bio}</p></div></section>

      <section className="section">
        <div className="container about-grid">
          <aside className="about-aside">
            <div className="portrait-frame small"><img src="/heritage/owner-portrait.jpg" alt="Portrait of Kwaku Baawine" /></div>
            <p className="about-role">{author.role}</p>
            <dl className="vitals">
              {vitals.map(vital => <div key={vital.label}><dt>{vital.label}</dt><dd>{vital.value}</dd></div>)}
            </dl>
            <p className="vitals-heading">Education</p>
            <ul className="vitals-education">
              {author.education.map(school => <li key={school.school}><strong>{school.school}</strong><span>{school.place}</span></li>)}
            </ul>
          </aside>

          <div className="prose">
            <Eyebrow>From the record</Eyebrow>
            <h2>Five fields, one temperament.</h2>
            <p>Kwaku Baawine was born in Accra on 23 August 1948 and traces his family to Lambussie, in Ghana's Upper West Region. He entered the public service in 1969 as an External Intelligence Officer in the Research Department. He is the father of four children.</p>
            <p>The early decades were spent largely abroad: the Ghana Embassy in Beirut from 1972, a special assignment in Cairo in 1976, consular duty in Jeddah from 1981, and from 1982 the post of Head of Embassy in Saudi Arabia, with concurrent accreditation to Kuwait. Back in Ghana he served at the Ministry of Health, then from 1988 as Principal Administrative Officer of the Ghana Guinea Worm Project — the quiet administrative work behind a disease that had burdened the country's most remote communities for generations.</p>
            <p>In Wa he worked for the National Disaster Management Organization, as Deputy Chief Disaster Management Officer from 1998 and Chief Disaster Management Officer from 2004. In 2007 he was appointed Principal Security Analyst for the National Security Council of Ghana, and served as Regional Security Coordinator for the Upper West Region. He was educated at the American University in Cairo and at the Ghana Institute of Management and Public Administration.</p>
            <div className="notice">
              <ShieldCheck size={18} />
              <div><strong>What this record does not include</strong><p>The titles and dates above record appointments held. They say nothing about operations, methods, sources, or the substance of any classified work. Several of the offices listed are not in the habit of publishing their files; this archive will not do so on their behalf.</p></div>
            </div>
            <div className="about-sections">
              <div><span>01</span><div><h3>A career across five very different rooms</h3><p>Intelligence research, diplomacy, health administration, disaster response and security analysis reward different temperaments. The through-line is the same: sit with a problem until you understand it, then act with restraint. Much of this work was deliberately unseen, and it did not need applause to matter.</p></div></div>
              <div><span>02</span><div><h3>Leadership, learned slowly</h3><p>Leadership, in practice, meant making institutions function when nobody was watching, and handing over something steadier than what you inherited. The most useful leaders work themselves out of a job by making the next people unnecessary to rescue. That is influence in its most generous form.</p></div></div>
              <div><span>03</span><div><h3>What this archive is for</h3><p>These pages gather what a long working life made visible: the value of evidence, the compounding worth of patience, and what a country owes the generation that follows. They are written for readers in Lambussie, in Wa, in Accra, and wherever Ghanaians are thinking seriously about public responsibility.</p></div></div>
            </div>
          </div>
        </div>
      </section>

      <section className="section section-paper">
        <div className="container">
          <div className="section-heading"><div><Eyebrow>Appointments</Eyebrow><h2>The postings, in order.</h2></div></div>
          <ol className="timeline">
            {careerTimeline.map(step => (
              <li key={`${step.year} ${step.role}`}>
                <span className="timeline-year">{step.year}</span>
                <div className="timeline-body"><strong>{step.role}</strong>{step.place && <span className="timeline-place">{step.place}</span>}</div>
              </li>
            ))}
          </ol>
        </div>
      </section>
    </main>
    <Footer />
  </>;
}

function Articles() { const [query, setQuery] = useState(""); const [category, setCategory] = useState("All essays"); const { items } = useSiteArticles(); const categoryList = useMemo(() => ["All essays", ...Array.from(new Set(items.map(article => article.category)))], [items]); const filtered = useMemo(() => items.filter(a => (!query || `${a.title} ${a.excerpt}`.toLowerCase().includes(query.toLowerCase())) && (category === "All essays" || a.category === category)), [items, query, category]); return <><Header /><main><section className="page-hero compact"><div className="container"><Eyebrow>The archive</Eyebrow><h1>Articles & <em>perspectives.</em></h1><p>Essays on leadership, public responsibility, national development and the lived lessons in between.</p></div></section><section className="section"><div className="container"><div className="filters"><label className="search"><Search size={17} /><input value={query} onChange={e => setQuery(e.target.value)} placeholder="Search the archive" /></label><div className="category-list">{categoryList.map(item => <button key={item} className={category === item ? "selected" : ""} onClick={() => setCategory(item)}>{item}</button>)}</div></div><div className="archive-list">{filtered.map((article, index) => <Link href={`/articles/${article.slug}`} className="archive-row" key={article.slug}><span className="archive-number">{String(index + 1).padStart(2, "0")}</span><div className="archive-image" style={{ backgroundImage: `url(${article.image})` }} /><div className="archive-copy"><p className="article-meta">{article.category} <span>·</span> {article.date}</p><h2>{article.title}</h2><p>{article.excerpt}</p></div><ArrowUpRight className="archive-arrow" size={20} /></Link>)}{filtered.length === 0 && <div className="empty-state">No essays found. Try a different phrase or category.</div>}</div></div></section></main><Footer /></>; }

function LikeButton({ slug, articleId }: { slug: string; articleId?: number }) { const key = `liked:${slug}`; const visitorKey = `visitor-key`; const [liked, setLiked] = useState(() => localStorage.getItem(key) === "true"); const fallbackCount = Number(localStorage.getItem(`likes:${slug}`) || 0); const remoteCount = trpc.articles.likeCount.useQuery({ articleId: articleId ?? 0 }, { enabled: Boolean(articleId) }); const toggleLike = trpc.articles.toggleLike.useMutation(); const count = articleId ? (remoteCount.data ?? 0) : fallbackCount; const toggle = async () => { const next = !liked; setLiked(next); if (articleId) { const storedVisitor = localStorage.getItem(visitorKey) || crypto.randomUUID(); localStorage.setItem(visitorKey, storedVisitor); const result = await toggleLike.mutateAsync({ articleId, visitorKey: storedVisitor }); remoteCount.refetch(); setLiked(result.liked); } else { const nextCount = Math.max(0, count + (next ? 1 : -1)); setLocalLikeState(slug, next, nextCount); } }; return <button className={liked ? "like-button liked" : "like-button"} onClick={toggle} disabled={toggleLike.isPending}><Heart size={18} fill={liked ? "currentColor" : "none"} /><span>{liked ? "Liked" : "Like this essay"}</span><b>{count}</b></button>; }

function setLocalLikeState(slug: string, liked: boolean, count: number) { localStorage.setItem(`liked:${slug}`, String(liked)); localStorage.setItem(`likes:${slug}`, String(count)); }

function ArticlePage({ slug }: { slug: string }) { const { items } = useSiteArticles(); const remote = trpc.articles.bySlug.useQuery({ slug }); const article = remote.data ? toDisplayArticle(remote.data) : getArticle(slug); if (!article) return <NotFound />; const index = items.findIndex(item => item.slug === slug); const related = items.filter(item => item.slug !== slug).slice(0, 2); const previous = index > 0 ? items[index - 1] : undefined; const next = index >= 0 && index < items.length - 1 ? items[index + 1] : undefined; return <><Header /><main><article><div className="article-hero"><div className="container article-hero-inner"><Link className="back-link" href="/articles"><ChevronLeft size={16} /> Back to archive</Link><p className="article-kicker">{article.category}</p><h1>{article.title}</h1><p className="article-dek">{article.excerpt}</p><div className="article-byline"><span>By {author.name}</span><span>{article.date}</span><span>{article.readTime}</span></div></div></div><div className="container reading-layout"><div className="article-cover" style={{ backgroundImage: `url(${article.image})` }} /><div className="reading-main"><div className="share-row"><LikeButton slug={article.slug} articleId={remote.data?.id} /><button className="share-button" onClick={() => navigator.share?.({ title: article.title, url: window.location.href })}><Share2 size={17} /> Share</button></div><div className="article-body">{article.body.map((paragraph, i) => <p key={i}>{paragraph}</p>)}<blockquote>“The quality of public life is shaped by the quality of attention we bring to it.”</blockquote><p>These reflections are offered in the spirit of learning together: with respect for evidence, a willingness to listen and a commitment to keeping public conversation constructive.</p></div><div className="article-disclaimer"><strong>Editorial note</strong><span>This platform publishes only information the owner is authorised to disclose. It does not publish confidential, classified, operational or sensitive security information.</span></div><div className="article-nav">{previous ? <Link href={`/articles/${previous.slug}`}><ChevronLeft size={17} /><span>Previous essay<strong>{previous.title}</strong></span></Link> : <span />}{next ? <Link className="next" href={`/articles/${next.slug}`}><span>Next essay<strong>{next.title}</strong></span><ChevronRight size={17} /></Link> : <span />}</div></div></div><section className="section section-paper"><div className="container"><div className="section-heading"><div><Eyebrow>Continue reading</Eyebrow><h2>More from the archive.</h2></div></div><div className="article-grid">{related.map(a => <ArticleCard key={a.slug} article={a} />)}</div></div></section></article></main><Footer /></>; }

function Contact() { const [sent, setSent] = useState(false); const contact = trpc.contact.submit.useMutation(); return <><Header /><main><section className="page-hero compact"><div className="container narrow"><Eyebrow>Contact</Eyebrow><h1>Start a <em>considered</em> conversation.</h1><p>For speaking invitations, editorial correspondence or a thoughtful note, use the form below.</p></div></section><section className="section"><div className="container contact-grid"><div className="contact-copy"><h2>Good conversations begin with a clear question.</h2><p>Messages are reviewed by the owner or a designated administrator. Please do not include confidential, classified or operational security information.</p><div className="contact-links"><a href="https://wa.me/233000000000" target="_blank"><span>WhatsApp</span><ArrowUpRight size={16} /></a><a href="https://facebook.com" target="_blank"><span>Facebook</span><ArrowUpRight size={16} /></a><a href="mailto:hello@kwakubaawine.example"><span>hello@kwakubaawine.example</span><ArrowUpRight size={16} /></a></div></div><div className="form-card">{sent ? <div className="success-state"><div className="success-icon"><Check size={22} /></div><h2>Message received.</h2><p>Thank you for reaching out. The administrator will review your note and respond through the contact details you provided.</p><button className="button button-dark" onClick={() => setSent(false)}>Send another note</button></div> : <form onSubmit={async e => { e.preventDefault(); const form = new FormData(e.currentTarget); await contact.mutateAsync({ name: String(form.get("name")), email: String(form.get("email")), subject: String(form.get("subject")), message: String(form.get("message")) }); setSent(true); }}><label>Name<input name="name" required placeholder="Your name" /></label><label>Email<input name="email" required type="email" placeholder="you@example.com" /></label><label>Subject<input name="subject" required placeholder="What would you like to discuss?" /></label><label>Message<textarea name="message" required rows={5} placeholder="Write your message here..." /></label><button className="button button-dark" type="submit" disabled={contact.isPending}>{contact.isPending ? "Sending…" : <>Send message <ArrowUpRight size={17} /></>}</button></form>}</div></div></section></main><Footer /></>; }

function Admin() { return <><Header /><main><section className="admin-shell"><div className="container admin-inner"><div className="admin-badge">ADMIN / OWNER ACCESS</div><h1>Your publishing desk.</h1><p>The protected content management dashboard will live here, with article drafting, scheduling, profile editing and site settings in one calm workspace.</p><div className="admin-preview"><div><span className="eyebrow">Next build milestone</span><h2>Publish without touching code.</h2><p>Connect secure owner login and the persistent publishing database to manage the archive from your phone.</p></div><div className="admin-stats"><span><b>04</b> sample essays</span><span><b>—</b> verified profile</span><span><b>—</b> live messages</span></div></div><Link className="button button-light" href="/contact">Request admin setup <ArrowUpRight size={17} /></Link></div></section></main><Footer /></>; }

function NotFound() { return <><Header /><main><section className="page-hero"><div className="container narrow"><Eyebrow>404</Eyebrow><h1>That page is not in the <em>archive.</em></h1><p>The page may have moved, or it may not have been published yet.</p><Link className="button button-dark" href="/">Return home <ArrowUpRight size={17} /></Link></div></section></main><Footer /></>; }

export default function App() { const [location] = useLocation(); usePageView(location); return <Switch><Route path="/" component={Home} /><Route path="/about" component={About} /><Route path="/articles" component={Articles} /><Route path="/articles/:slug">{params => <ArticlePage slug={params.slug} />}</Route><Route path="/contact" component={Contact} /><Route path="/admin" component={AdminWorkspace} /><Route component={NotFound} /></Switch>; }

import { useRef, useState } from "react";
import { ArrowUpRight, BarChart3, ImagePlus, LogIn, LogOut, Plus, RefreshCw, Save, Trash2, Upload, X } from "lucide-react";
import { Link } from "wouter";
import { trpc } from "./lib/trpc";

type Draft = {
  id?: number;
  slug: string;
  title: string;
  excerpt: string;
  category: string;
  coverImage: string;
  body: string;
  status: "draft" | "published" | "scheduled";
  featured: boolean;
};

const emptyDraft: Draft = {
  slug: "",
  title: "",
  excerpt: "",
  category: "National development",
  coverImage: "",
  body: "",
  status: "draft",
  featured: false,
};

const MAX_IMAGE_SIZE = 8 * 1024 * 1024;
const ACCEPTED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"];

function LoginGate() {
  const utils = trpc.useUtils();
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const login = trpc.auth.login.useMutation();
  const pending = login.isPending;

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError("");
    try {
      await login.mutateAsync({ identifier, password });
      await utils.auth.me.invalidate();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong. Please try again.");
    }
  };

  return (
    <main className="admin-shell">
      <div className="container admin-inner admin-gate">
        <div className="admin-badge">KWAKUBAAWINE / ADMIN</div>
        <h1>Welcome back.</h1>
        <p>Sign in to your publishing desk to create and edit posts. Access is limited to the administrator account.</p>
        <form className="admin-auth-form" onSubmit={submit}>
          <label>Username or email<input required value={identifier} onChange={e => setIdentifier(e.target.value)} placeholder="kwakubaawine" autoComplete="username" /></label>
          <label>Password<input type="password" required value={password} onChange={e => setPassword(e.target.value)} placeholder="Your password" autoComplete="current-password" /></label>
          {error && <p className="image-error" role="alert">{error}</p>}
          <button className="button button-light" type="submit" disabled={pending}>
            <LogIn size={17} /> {pending ? "Please wait…" : "Sign in"}
          </button>
        </form>
        <Link className="admin-back" href="/">Return to the public site</Link>
      </div>
    </main>
  );
}

function AnalyticsPanel() {
  const analytics = trpc.admin.analytics.useQuery();
  const data = analytics.data;

  if (analytics.isLoading) {
    return <div className="analytics"><p className="admin-muted">Loading analytics…</p></div>;
  }
  if (!data) {
    return <div className="analytics"><p className="admin-muted">Analytics are unavailable right now.</p></div>;
  }

  const maxViews = Math.max(1, ...data.daily.map(point => point.views));
  const formatDay = (date: string) => new Date(`${date}T00:00:00`).toLocaleDateString("en-GB", { day: "2-digit", month: "short" });
  const formatStamp = (value: string | null) => (value ? new Date(value).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" }) : "—");

  return (
    <div className="analytics">
      <div className="analytics-head">
        <div>
          <span className="eyebrow">Site analytics</span>
          <h2>How the archive is performing.</h2>
        </div>
        <button className="button button-light" onClick={() => analytics.refetch()} disabled={analytics.isFetching}>
          <RefreshCw size={15} /> {analytics.isFetching ? "Refreshing…" : "Refresh"}
        </button>
      </div>

      <div className="stat-grid">
        <div className="stat-card"><span>Total views</span><strong>{data.totals.views.toLocaleString()}</strong></div>
        <div className="stat-card"><span>Unique visitors</span><strong>{data.totals.visitors.toLocaleString()}</strong></div>
        <div className="stat-card"><span>Views today</span><strong>{data.totals.today.toLocaleString()}</strong></div>
        <div className="stat-card"><span>Last 7 days</span><strong>{data.totals.last7.toLocaleString()}</strong></div>
        <div className="stat-card"><span>Last 30 days</span><strong>{data.totals.last30.toLocaleString()}</strong></div>
      </div>

      <div className="analytics-block">
        <h3>Views · last 14 days</h3>
        {data.daily.length === 0 ? (
          <p className="admin-muted">No traffic recorded yet. Views will appear here as readers visit the site.</p>
        ) : (
          <div className="chart">
            {data.daily.map(point => (
              <div className="chart-col" key={point.date} title={`${point.date} · ${point.views} views · ${point.visitors} visitors`}>
                <div className="chart-bar" style={{ height: `${Math.max(2, Math.round((point.views / maxViews) * 100))}%` }} />
                <span>{formatDay(point.date)}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="analytics-block">
        <h3>Post performance</h3>
        {data.posts.length === 0 ? (
          <p className="admin-muted">No posts yet.</p>
        ) : (
          <div className="table-scroll">
            <table className="metrics-table">
              <thead><tr><th>Post</th><th>Status</th><th>Views</th><th>Visitors</th><th>Likes</th><th>Last viewed</th></tr></thead>
              <tbody>
                {data.posts.map(post => (
                  <tr key={post.articleId}>
                    <td><strong>{post.title}</strong><small>{post.slug}</small></td>
                    <td><span className={`status-pill ${post.status}`}>{post.status}</span></td>
                    <td>{post.views.toLocaleString()}</td>
                    <td>{post.uniqueVisitors.toLocaleString()}</td>
                    <td>{post.likes.toLocaleString()}</td>
                    <td>{formatStamp(post.lastViewedAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="analytics-block">
        <h3>Top pages</h3>
        {data.topPages.length === 0 ? (
          <p className="admin-muted">No page views recorded yet.</p>
        ) : (
          <ul className="top-pages">
            {data.topPages.map(page => (
              <li key={page.path}><span>{page.path}</span><b>{page.views.toLocaleString()}</b></li>
            ))}
          </ul>
        )}
      </div>

      <p className="analytics-foot">Updated {new Date(data.generatedAt).toLocaleString("en-GB")}.</p>
    </div>
  );
}

export default function AdminWorkspace() {
  const auth = trpc.auth.me.useQuery();
  const utils = trpc.useUtils();
  // Signing out was previously impossible from this screen. The server exposes
  // auth.logout and the template hook calls it, but the workspace rendered no
  // control, so a one-year cookie could never be cleared by hand. Seeding the
  // cached identity to null on success flips the view back to the login gate
  // immediately, rather than leaving the dashboard visible until the next refetch.
  const logout = trpc.auth.logout.useMutation({
    onSuccess: () => {
      utils.auth.me.setData(undefined, null);
    },
  });
  const articles = trpc.admin.listArticles.useQuery(undefined, { enabled: Boolean(auth.data) });
  const createArticle = trpc.admin.createArticle.useMutation({
    onSuccess: () => {
      articles.refetch();
      setDraft(emptyDraft);
    },
  });
  const updateArticle = trpc.admin.updateArticle.useMutation({
    onSuccess: () => {
      articles.refetch();
      setDraft(emptyDraft);
    },
  });
  const deleteArticle = trpc.admin.deleteArticle.useMutation({ onSuccess: () => articles.refetch() });
  const uploadImage = trpc.admin.uploadArticleImage.useMutation();
  const fileInput = useRef<HTMLInputElement>(null);
  const publishIntent = useRef(false);
  const [draft, setDraft] = useState<Draft>(emptyDraft);
  const [isDragging, setIsDragging] = useState(false);
  const [imageError, setImageError] = useState("");
  const [view, setView] = useState<"content" | "analytics">("content");

  const set = (key: keyof Draft, value: string | boolean) =>
    setDraft(current => ({ ...current, [key]: value }));

  const edit = (article: NonNullable<typeof articles.data>[number]) => {
    setDraft({
      id: article.id,
      slug: article.slug,
      title: article.title,
      excerpt: article.excerpt,
      category: article.category,
      coverImage: article.coverImage ?? "",
      body: article.body,
      status: article.status,
      featured: Boolean(article.featured),
    });
    setImageError("");
  };

  const uploadCoverImage = async (file: File) => {
    setImageError("");
    if (!ACCEPTED_IMAGE_TYPES.includes(file.type)) {
      setImageError("Please choose a JPG, PNG, WebP or GIF image.");
      return;
    }
    const mimeType = file.type as "image/jpeg" | "image/png" | "image/webp" | "image/gif";
    if (file.size > MAX_IMAGE_SIZE) {
      setImageError("Images must be 8 MB or smaller.");
      return;
    }

    try {
      const data = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => {
          const result = String(reader.result || "");
          const base64 = result.split(",")[1];
          if (base64) resolve(base64);
          else reject(new Error("The selected image could not be read."));
        };
        reader.onerror = () => reject(new Error("The selected image could not be read."));
        reader.readAsDataURL(file);
      });

      const result = await uploadImage.mutateAsync({
        filename: file.name,
        mimeType,
        data,
      });
      set("coverImage", result.url);
    } catch (error) {
      setImageError(error instanceof Error ? error.message : "Image upload failed. Please try again.");
    }
  };

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) void uploadCoverImage(file);
    event.target.value = "";
  };

  const handleDrop = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsDragging(false);
    const file = event.dataTransfer.files?.[0];
    if (file) void uploadCoverImage(file);
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    const status: Draft["status"] = publishIntent.current ? "published" : draft.status;
    publishIntent.current = false;
    const payload = {
      slug: draft.slug,
      title: draft.title,
      excerpt: draft.excerpt,
      body: draft.body,
      category: draft.category,
      coverImage: draft.coverImage || undefined,
      status,
      featured: draft.featured,
    };
    if (draft.id) await updateArticle.mutateAsync({ id: draft.id, ...payload });
    else await createArticle.mutateAsync(payload);
  };

  const busy = createArticle.isPending || updateArticle.isPending || uploadImage.isPending;

  // Render a neutral placeholder while the session check is in flight. Falling
  // straight through to LoginGate here made an already-authenticated owner see a
  // "Welcome back" flash and then the dashboard, which is exactly what made a
  // correctly enforced gate look like one that had been bypassed.
  if (auth.isLoading) {
    return (
      <main className="admin-shell">
        <div className="container admin-inner admin-gate">
          <div className="admin-badge">KWAKUBAAWINE / ADMIN</div>
          <p className="admin-muted">Checking your session…</p>
        </div>
      </main>
    );
  }

  // Fail closed: no verified session means the form, never the workspace.
  if (!auth.data) {
    return <LoginGate />;
  }

  return (
    <main className="admin-shell admin-app">
      <div className="container admin-inner">
        <div className="admin-topbar">
          <div>
            <div className="admin-badge">KWAKUBAAWINE / ADMIN</div>
            <h1>Publishing desk.</h1>
            <p>Create, edit and publish posts — and track how the archive performs.</p>
          </div>
          <div className="admin-topbar-actions">
            {/* Names the active identity so "already signed in" is visible, and offers
                the only way to end that session without clearing browser storage. */}
            <div className="admin-user">
              <span className="admin-user-id">
                <strong>{auth.data.name || auth.data.openId}</strong>
                <small>Administrator · 12-hour session</small>
              </span>
              <button className="admin-signout" onClick={() => logout.mutate()} disabled={logout.isPending}>
                <LogOut size={15} /> {logout.isPending ? "Signing out…" : "Sign out"}
              </button>
            </div>
            <div className="admin-tabs">
              <button className={view === "content" ? "active" : ""} onClick={() => setView("content")}>Content</button>
              <button className={view === "analytics" ? "active" : ""} onClick={() => setView("analytics")}><BarChart3 size={15} /> Analytics</button>
            </div>
            <Link className="button button-light" href="/"><ArrowUpRight size={17} /> View website</Link>
          </div>
        </div>
        {view === "analytics" ? <AnalyticsPanel /> : (
        <div className="admin-layout">
          <aside className="admin-list">
            <div className="admin-list-heading"><span>Posts</span><button onClick={() => { setDraft(emptyDraft); setImageError(""); }}><Plus size={16} /> New</button></div>
            {articles.data?.map(article => (
              <button className={draft.id === article.id ? "admin-post active" : "admin-post"} key={article.id} onClick={() => edit(article)}>
                <span>{article.status}</span><strong>{article.title}</strong><small>{article.category}</small>
              </button>
            ))}
            {!articles.data?.length && <p className="admin-muted">No posts yet. Start with a new essay.</p>}
          </aside>
          <section className="admin-editor">
            <div className="editor-heading">
              <div><span className="eyebrow">{draft.id ? "Edit post" : "New post"}</span><h2>{draft.id ? "Refine the record." : "Write for the archive."}</h2></div>
              {draft.id && <button className="delete-button" onClick={async () => { if (window.confirm("Delete this post permanently?")) await deleteArticle.mutateAsync({ id: draft.id! }); setDraft(emptyDraft); }}><Trash2 size={15} /> Delete</button>}
            </div>
            <form onSubmit={submit} className="editor-form">
              <div className="editor-two">
                <label>Title<input required value={draft.title} onChange={e => set("title", e.target.value)} placeholder="A clear, considered headline" /></label>
                <label>Slug<input required pattern="[a-z0-9-]+" value={draft.slug} onChange={e => set("slug", e.target.value)} placeholder="headline-in-lowercase" /></label>
              </div>
              <label>Excerpt<textarea required rows={2} value={draft.excerpt} onChange={e => set("excerpt", e.target.value)} placeholder="A short summary for cards and search results" /></label>
              <div className="editor-two">
                <label>Category<select value={draft.category} onChange={e => set("category", e.target.value)}><option>National development</option><option>Leadership & governance</option><option>Security awareness</option><option>Intelligence & strategic thinking</option><option>Personal reflections</option><option>Education & society</option></select></label>
                <div className="image-field">
                  <span className="field-label">Article image</span>
                  <div
                    className={isDragging ? "image-dropzone is-dragging" : "image-dropzone"}
                    onDragEnter={event => { event.preventDefault(); setIsDragging(true); }}
                    onDragOver={event => { event.preventDefault(); setIsDragging(true); }}
                    onDragLeave={event => { if (event.currentTarget === event.target) setIsDragging(false); }}
                    onDrop={handleDrop}
                    onClick={() => fileInput.current?.click()}
                    role="button"
                    tabIndex={0}
                    onKeyDown={event => { if (event.key === "Enter" || event.key === " ") fileInput.current?.click(); }}
                  >
                    <input ref={fileInput} type="file" accept={ACCEPTED_IMAGE_TYPES.join(",")} onChange={handleFileChange} hidden />
                    {draft.coverImage ? (
                      <div className="image-preview-wrap">
                        <img src={draft.coverImage} alt="Selected article cover preview" className="image-preview" />
                        <span className="image-change"><Upload size={14} /> Drop to replace or click to choose another</span>
                        <button type="button" className="image-remove" aria-label="Remove article image" onClick={event => { event.stopPropagation(); set("coverImage", ""); }}><X size={14} /></button>
                      </div>
                    ) : (
                      <><ImagePlus size={24} /><strong>Drag and drop an image here</strong><span>or click to browse · JPG, PNG, WebP or GIF · 8 MB max</span></>
                    )}
                  </div>
                  {uploadImage.isPending && <p className="image-status">Uploading image…</p>}
                  {imageError && <p className="image-error" role="alert">{imageError}</p>}
                  <label className="image-url-label">Or use an image URL<input value={draft.coverImage.startsWith("/uploads/") ? "" : draft.coverImage} onChange={e => set("coverImage", e.target.value)} placeholder="https://…" /></label>
                </div>
              </div>
              <label>Article body<textarea required rows={12} value={draft.body} onChange={e => set("body", e.target.value)} placeholder="Write the full article here. Separate paragraphs with a blank line." /></label>
              <div className="editor-controls">
                <label className="status-label">Status<select value={draft.status} onChange={e => set("status", e.target.value as Draft["status"])}><option value="draft">Draft</option><option value="published">Published</option><option value="scheduled">Scheduled</option></select></label>
                <label className="check-label"><input type="checkbox" checked={draft.featured} onChange={e => set("featured", e.target.checked)} /> Feature on home page</label>
                <div className="editor-actions">
                  <button className="button button-light" type="submit" disabled={busy}><Save size={16} /> Save</button>
                  <button className="button button-dark" type="submit" disabled={busy} onClick={() => { publishIntent.current = true; }}><Upload size={16} /> {draft.status === "published" ? "Publish update" : "Publish"}</button>
                </div>
              </div>
              <p className="editor-hint">Publish makes the essay live on the public site. Save keeps it as a {draft.status} post without publishing.</p>
            </form>
          </section>
        </div>
        )}
      </div>
    </main>
  );
}

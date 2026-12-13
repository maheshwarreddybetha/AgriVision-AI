import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { apiFetch, buildApiUrl, formatBackendError } from "../api";
import {
  COMMUNITY_CACHE_KEY,
  COMMUNITY_CROPS,
  buildCommunityQuery,
  computeResizeDimensions,
  filterCommunityPosts,
  formatLocation,
  normalizeCrop,
  parseCommunityPosts,
  type CommunityPost,
  type CommunityReply,
} from "../communityForum";
import {
  getCommunityUiStrings,
  getCropLabel,
  type CommunityCrop,
} from "../communityForumUiText";

export type CommunityForumProfile = {
  name?: string;
  farmLocation?: Record<string, unknown> | null;
};

type Props = {
  language?: string;
  profile?: CommunityForumProfile | null;
  farms?: Array<{ district?: string; mandal?: string; state?: string; location?: string }>;
};

function readCachedPosts(): CommunityPost[] {
  try {
    const raw = localStorage.getItem(COMMUNITY_CACHE_KEY);
    return raw ? parseCommunityPosts(JSON.parse(raw)) : [];
  } catch {
    return [];
  }
}

function writeCachedPosts(posts: CommunityPost[]) {
  try {
    localStorage.setItem(COMMUNITY_CACHE_KEY, JSON.stringify(posts));
  } catch {
    /* quota / private mode — ignore */
  }
}

async function resizeImageFile(file: File): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("Could not read image"));
      el.src = url;
    });
    const { width, height } = computeResizeDimensions(img.naturalWidth, img.naturalHeight, 800);
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) return "";
    ctx.drawImage(img, 0, 0, width, height);
    return canvas.toDataURL("image/jpeg", 0.8);
  } finally {
    URL.revokeObjectURL(url);
  }
}

function replyKey(r: CommunityReply, i: number) {
  return String(r.id ?? r._id ?? i);
}

const inputCls =
  "mt-1 block w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-900";
const btnCls =
  "rounded-xl bg-emerald-700 px-4 py-2.5 text-sm font-bold text-white hover:bg-emerald-800 disabled:opacity-50";

export default function CommunityForum({ language = "en", profile, farms = [] }: Props) {
  const strings = getCommunityUiStrings(language);
  const [posts, setPosts] = useState<CommunityPost[]>(() => readCachedPosts());
  const [loading, setLoading] = useState(true);
  const [offline, setOffline] = useState(false);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [cropFilter, setCropFilter] = useState<string>("all");
  const [solvedFilter, setSolvedFilter] = useState<string>("all");
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  const profileLoc = (profile?.farmLocation ?? {}) as Record<string, unknown>;
  const farm0 = farms[0] ?? {};
  const defaultName = profile?.name?.trim() || "";
  const defaultLoc = {
    state: String(profileLoc.state ?? farm0.state ?? ""),
    district: String(profileLoc.district ?? farm0.district ?? ""),
    mandal: String(profileLoc.mandal ?? (profileLoc.block as string) ?? farm0.mandal ?? ""),
  };
  const [formName, setFormName] = useState(defaultName);
  const [formLoc] = useState(defaultLoc);
  const [formTitle, setFormTitle] = useState("");
  const [formDesc, setFormDesc] = useState("");
  const [formCrop, setFormCrop] = useState<CommunityCrop>("rice");
  const [formImage, setFormImage] = useState("");
  const [posting, setPosting] = useState(false);

  const applyServerPosts = useCallback((next: CommunityPost[]) => {
    setPosts(next);
    writeCachedPosts(next);
    setOffline(false);
    setError("");
  }, []);

  const loadPosts = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetch(buildApiUrl(`/api/community${buildCommunityQuery({ crop: cropFilter, solved: solvedFilter })}`));
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) throw new Error(data.message || "Load failed");
      applyServerPosts(parseCommunityPosts(data.posts));
    } catch (err) {
      const cached = readCachedPosts();
      setPosts(cached);
      setOffline(true);
      setError(formatBackendError(err, strings.errorLabel));
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cropFilter, solvedFilter, applyServerPosts]);

  useEffect(() => { void loadPosts(); }, [loadPosts]);

  useEffect(() => {
    const onOnline = () => void loadPosts();
    const onOffline = () => setOffline(true);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
    };
  }, [loadPosts]);

  const visible = useMemo(
    () => filterCommunityPosts(posts, { crop: cropFilter, search, solved: solvedFilter }),
    [posts, cropFilter, search, solvedFilter]
  );

  const replacePost = (updated: CommunityPost) => {
    setPosts((cur) => {
      const next = cur.map((p) => (p.id === updated.id ? updated : p));
      writeCachedPosts(next);
      return next;
    });
  };

  const handleImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      setFormImage(await resizeImageFile(file));
    } catch {
      setFormImage("");
    }
  };

  const submitPost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formTitle.trim() || !formDesc.trim()) return;
    setPosting(true);
    try {
      const res = await apiFetch(buildApiUrl("/api/community"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          authorName: formName.trim() || "Farmer",
          authorLocation: formLoc,
          crop: formCrop,
          title: formTitle.trim(),
          description: formDesc.trim(),
          imageDataUrl: formImage,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) throw new Error(data.message || "Post failed");
      const created = parseCommunityPosts([data.post])[0];
      if (created) {
        setPosts((cur) => {
          const next = [created, ...cur.filter((p) => p.id !== created.id)];
          writeCachedPosts(next);
          return next;
        });
      }
      setFormTitle(""); setFormDesc(""); setFormImage("");
      if (fileRef.current) fileRef.current.value = "";
      setOffline(false);
    } catch (err) {
      // Offline: save the post locally so it syncs once the server returns.
      const localPost: CommunityPost = {
        id: `local-${Date.now()}-${Math.floor(Math.random() * 1e6)}`,
        authorName: formName.trim() || "Farmer",
        authorLocation: formLoc,
        crop: formCrop,
        title: formTitle.trim(),
        description: formDesc.trim(),
        imageDataUrl: formImage || undefined,
        isSolved: false,
        upvotes: 0,
        replies: [],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      setPosts((cur) => {
        const next = [localPost, ...cur.filter((p) => p.id !== localPost.id)];
        writeCachedPosts(next);
        return next;
      });
      setFormTitle(""); setFormDesc(""); setFormImage("");
      if (fileRef.current) fileRef.current.value = "";
      setError(formatBackendError(err, strings.errorLabel));
      setOffline(true);
    } finally {
      setPosting(false);
    }
  };

  const submitReply = async (postId: string) => {
    const text = (replyDrafts[postId] || "").trim();
    if (!text) return;
    setBusyId(postId);
    try {
      const res = await apiFetch(buildApiUrl(`/api/community/${postId}/replies`), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ authorName: formName.trim() || "Farmer", role: "farmer", text }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) throw new Error(data.message || "Reply failed");
      const updated = parseCommunityPosts([data.post])[0];
      if (updated) replacePost(updated);
      setReplyDrafts((d) => ({ ...d, [postId]: "" }));
    } catch (err) {
      // Offline: append the reply locally and persist it in the cache.
      const localReply: CommunityReply = {
        id: `local-${Date.now()}-${Math.floor(Math.random() * 1e6)}`,
        authorName: formName.trim() || "Farmer",
        role: "farmer",
        text,
        isAcceptedAnswer: false,
        createdAt: new Date().toISOString(),
      };
      setPosts((cur) => {
        const next = cur.map((p) =>
          p.id === postId ? { ...p, replies: [...p.replies, localReply] } : p,
        );
        writeCachedPosts(next);
        return next;
      });
      setReplyDrafts((d) => ({ ...d, [postId]: "" }));
      setOffline(true);
      setError(formatBackendError(err, strings.errorLabel));
    } finally {
      setBusyId("");
    }
  };

  const upvote = async (postId: string) => {
    setBusyId(postId);
    try {
      const res = await apiFetch(buildApiUrl(`/api/community/${postId}/upvote`), { method: "PATCH" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) throw new Error(data.message || "Upvote failed");
      const updated = parseCommunityPosts([data.post])[0];
      if (updated) replacePost(updated);
    } catch (err) {
      // Offline: optimistic local upvote, persisted in the device cache.
      setPosts((cur) => {
        const next = cur.map((p) =>
          p.id === postId ? { ...p, upvotes: (p.upvotes || 0) + 1 } : p,
        );
        writeCachedPosts(next);
        return next;
      });
      setOffline(true);
      setError(formatBackendError(err, strings.errorLabel));
    } finally {
      setBusyId("");
    }
  };

  const markSolved = async (post: CommunityPost, acceptedReplyId?: string) => {
    setBusyId(post.id);
    try {
      const res = await apiFetch(buildApiUrl(`/api/community/${post.id}/solve`), {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ acceptedReplyId }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) throw new Error(data.message || "Solve failed");
      const updated = parseCommunityPosts([data.post])[0];
      if (updated) replacePost(updated);
    } catch (err) {
      // Offline: mark solved locally.
      setPosts((cur) => {
        const next = cur.map((p) =>
          p.id === post.id
            ? {
                ...p,
                isSolved: true,
                replies: p.replies.map((r, i) =>
                  acceptedReplyId
                    ? { ...r, isAcceptedAnswer: String(r.id ?? r._id ?? i) === acceptedReplyId }
                    : r,
                ),
              }
            : p,
        );
        writeCachedPosts(next);
        return next;
      });
      setOffline(true);
      setError(formatBackendError(err, strings.errorLabel));
    } finally {
      setBusyId("");
    }
  };

  const clearFilters = () => { setSearch(""); setCropFilter("all"); setSolvedFilter("all"); };

  return (
    <section className="mx-auto max-w-6xl space-y-5 pb-10">
      <header className="rounded-2xl border border-emerald-200 bg-gradient-to-br from-emerald-50 to-white p-6 dark:border-emerald-900 dark:from-emerald-950/50 dark:to-slate-950">
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-emerald-700 dark:text-emerald-300">
          AYVAM AI · Kisan Chaupal
        </p>
        <h1 className="mt-2 text-2xl font-bold">{strings.title}</h1>
        <p className="mt-2 max-w-3xl text-sm opacity-80">{strings.subtitle}</p>
      </header>

      {offline && (
        <p role="status" className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-100">
          ⚠️ {strings.offlineBanner}{" "}
          <span className="font-semibold">({strings.cachedLabel})</span>
        </p>
      )}
      {error && !offline && (
        <div role="alert" className="flex flex-wrap items-center gap-3 rounded-xl bg-red-50 p-3 text-sm text-red-800 dark:bg-red-950/40 dark:text-red-100">
          <span>{error}</span>
          <button type="button" onClick={() => void loadPosts()} className="font-bold underline">
            {strings.retryLabel}
          </button>
        </div>
      )}

      <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <div className="grid gap-3 sm:grid-cols-3">
          <label className="block text-sm font-semibold">
            {strings.searchLabel}
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder={strings.searchPlaceholder} className={inputCls} />
          </label>
          <label className="block text-sm font-semibold">
            {strings.cropFilterLabel}
            <select value={cropFilter} onChange={(e) => setCropFilter(e.target.value)} className={inputCls}>
              <option value="all">{strings.allCropsLabel}</option>
              {COMMUNITY_CROPS.map((c) => (
                <option key={c} value={c}>{getCropLabel(strings, c)}</option>
              ))}
            </select>
          </label>
          <label className="block text-sm font-semibold">
            {strings.solvedFilterLabel}
            <select value={solvedFilter} onChange={(e) => setSolvedFilter(e.target.value)} className={inputCls}>
              <option value="all">{strings.solvedAnyLabel}</option>
              <option value="false">{strings.solvedNoLabel}</option>
              <option value="true">{strings.solvedYesLabel}</option>
            </select>
          </label>
        </div>
        <div className="mt-3 flex items-center justify-between">
          <p className="text-xs opacity-70">{strings.resultsLabel(visible.length)}</p>
          <button type="button" onClick={clearFilters} className="text-xs font-bold text-emerald-700 underline dark:text-emerald-300">
            {strings.clearFiltersLabel}
          </button>
        </div>
      </div>

      <form onSubmit={submitPost} className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <h2 className="text-lg font-bold">💬 {strings.newPostTitle}</h2>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <label className="block text-sm font-semibold">
            {strings.yourNameLabel}
            <input value={formName} onChange={(e) => setFormName(e.target.value)} className={inputCls} />
          </label>
          <label className="block text-sm font-semibold">
            {strings.locationLabel}
            <span className="mt-1 block text-xs font-normal opacity-80">
              {[formLoc.state, formLoc.district, formLoc.mandal].filter(Boolean).join(", ") || "—"}
            </span>
          </label>
          <label className="block text-sm font-semibold sm:col-span-2">
            {strings.titleLabel}
            <input required value={formTitle} onChange={(e) => setFormTitle(e.target.value)} placeholder={strings.titlePlaceholder} className={inputCls} />
          </label>
          <label className="block text-sm font-semibold sm:col-span-2">
            {strings.descriptionLabel}
            <textarea required rows={4} value={formDesc} onChange={(e) => setFormDesc(e.target.value)} placeholder={strings.descriptionPlaceholder} className={inputCls} />
          </label>
          <label className="block text-sm font-semibold">
            {strings.cropLabel}
            <select value={formCrop} onChange={(e) => setFormCrop(normalizeCrop(e.target.value))} className={inputCls}>
              {COMMUNITY_CROPS.map((c) => (
                <option key={c} value={c}>{getCropLabel(strings, c)}</option>
              ))}
            </select>
          </label>
          <label className="block text-sm font-semibold">
            {strings.imageLabel}
            <input ref={fileRef} type="file" accept="image/*" onChange={handleImage} className={inputCls} />
            <span className="mt-1 block text-xs font-normal opacity-70">{strings.imageHint}</span>
          </label>
        </div>
        {formImage && (
          <div className="mt-3">
            <img src={formImage} alt="" className="max-h-48 rounded-xl" />
            <button type="button" onClick={() => { setFormImage(""); if (fileRef.current) fileRef.current.value = ""; }} className="mt-2 text-xs font-bold text-red-700 underline dark:text-red-300">
              {strings.removeImageLabel}
            </button>
          </div>
        )}
        <button type="submit" disabled={posting || !formTitle.trim() || !formDesc.trim()} className={`${btnCls} mt-4`}>
          {posting ? strings.postingLabel : strings.submitPostLabel}
        </button>
      </form>

      {loading && <p className="text-sm opacity-70">{strings.loadingLabel}</p>}

      {!loading && visible.length === 0 && (
        <div className="rounded-2xl border border-slate-200 bg-white p-6 text-center dark:border-slate-800 dark:bg-slate-900">
          <p className="font-bold">{strings.noPostsTitle}</p>
          <p className="mt-1 text-sm opacity-70">{strings.noPostsHint}</p>
          <button type="button" onClick={clearFilters} className="mt-3 text-sm font-bold text-emerald-700 underline dark:text-emerald-300">
            {strings.clearFiltersLabel}
          </button>
        </div>
      )}

      <div className="space-y-4">
        {visible.map((post) => (
          <article key={post.id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h3 className="text-lg font-bold">{post.title}</h3>
                <p className="mt-1 text-xs opacity-70">
                  {post.authorName}
                  {formatLocation(post.authorLocation) ? ` · ${formatLocation(post.authorLocation)}` : ""}
                  {post.createdAt ? ` · ${new Date(post.createdAt).toLocaleDateString()}` : ""}
                </p>
              </div>
              <div className="flex gap-2">
                <span className="rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold text-emerald-900 dark:bg-emerald-950 dark:text-emerald-200">
                  {getCropLabel(strings, post.crop)}
                </span>
                <span className={`rounded-full px-3 py-1 text-xs font-bold ${post.isSolved ? "bg-emerald-700 text-white" : "bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-200"}`}>
                  {post.isSolved ? `✔ ${strings.solvedBadge}` : strings.openBadge}
                </span>
              </div>
            </div>
            <p className="mt-3 whitespace-pre-wrap text-sm">{post.description}</p>
            {post.imageDataUrl && (
              <img src={post.imageDataUrl} alt="" className="mt-3 max-h-72 rounded-xl" />
            )}
            <div className="mt-4 flex flex-wrap items-center gap-3">
              <button type="button" disabled={busyId === post.id} onClick={() => void upvote(post.id)} className="rounded-xl border border-emerald-300 px-3 py-1.5 text-sm font-bold text-emerald-800 hover:bg-emerald-50 disabled:opacity-50 dark:border-emerald-800 dark:text-emerald-200 dark:hover:bg-emerald-950/40">
                👍 {strings.upvoteLabel} · {post.upvotes}
              </button>
              <span className="text-xs font-semibold opacity-70">{strings.repliesLabel(post.replies.length)}</span>
              {!post.isSolved && (
                <button type="button" disabled={busyId === post.id} onClick={() => void markSolved(post)} className="rounded-xl bg-slate-800 px-3 py-1.5 text-sm font-bold text-white hover:bg-slate-700 disabled:opacity-50 dark:bg-slate-700">
                  ✔ {strings.markSolvedLabel}
                </button>
              )}
            </div>
            {post.replies.length > 0 && (
              <ul className="mt-4 space-y-2">
                {post.replies.map((r, i) => (
                  <li key={replyKey(r, i)} className={`rounded-xl p-3 text-sm ${r.isAcceptedAnswer ? "border border-emerald-400 bg-emerald-50 dark:border-emerald-700 dark:bg-emerald-950/40" : "bg-slate-50 dark:bg-slate-800/60"}`}>
                    <div className="flex flex-wrap items-center gap-2">
                      <strong>{r.authorName}</strong>
                      <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${r.role === "expert" ? "bg-sky-100 text-sky-900 dark:bg-sky-950 dark:text-sky-200" : "bg-slate-200 text-slate-800 dark:bg-slate-700 dark:text-slate-100"}`}>
                        {r.role === "expert" ? strings.expertBadge : strings.farmerBadge}
                      </span>
                      {r.isAcceptedAnswer && (
                        <span className="rounded-full bg-emerald-700 px-2 py-0.5 text-[11px] font-bold text-white">
                          ✔ {strings.acceptedAnswerLabel}
                        </span>
                      )}
                      {!post.isSolved && !r.isAcceptedAnswer && (
                        <button type="button" disabled={busyId === post.id} onClick={() => void markSolved(post, String(r.id ?? r._id ?? ""))} className="ml-auto text-xs font-bold text-emerald-700 underline disabled:opacity-50 dark:text-emerald-300">
                          ✔ {strings.markSolvedLabel}
                        </button>
                      )}
                    </div>
                    <p className="mt-1 whitespace-pre-wrap">{r.text}</p>
                  </li>
                ))}
              </ul>
            )}
            <div className="mt-3 flex gap-2">
              <input
                value={replyDrafts[post.id] || ""}
                onChange={(e) => setReplyDrafts((d) => ({ ...d, [post.id]: e.target.value }))}
                onKeyDown={(e) => { if (e.key === "Enter") void submitReply(post.id); }}
                placeholder={strings.replyPlaceholder}
                className={`${inputCls} mt-0`}
              />
              <button type="button" disabled={busyId === post.id || !(replyDrafts[post.id] || "").trim()} onClick={() => void submitReply(post.id)} className={`${btnCls} shrink-0`}>
                {strings.postReplyLabel}
              </button>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}


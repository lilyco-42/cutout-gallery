import {Shell,type Lang} from "@lyco-team/lilyco-shell";
import "@lyco-team/lilyco-ui/clarity.css";
import "@lyco-team/lilyco-shell/style.css";
import { lazy, Suspense, useCallback, useEffect, useMemo, useState } from "react";
import {
  ArrowUpRight,
  Bookmark,
  Flame,
  LogIn,
  LogOut,
  Plus,
  Scale,
  Search,
  ShieldCheck,
  Sparkles,
  User,
} from "lucide-react";
import type { CardItem, CreateCardReq } from "../shared/schema";
import { fetchCards, publishCard, toggleBookmark, toggleLike } from "./lib/api";
import { FlipPassCard } from "./components/FlipPassCard";
import type { AuthUser } from "./components/AuthModal";

const PublishModal = lazy(() =>
  import("./components/PublishModal").then((m) => ({ default: m.PublishModal })),
);
const CommentDrawer = lazy(() =>
  import("./components/CommentDrawer").then((m) => ({ default: m.CommentDrawer })),
);
const CompareModal = lazy(() =>
  import("./components/CompareModal").then((m) => ({ default: m.CompareModal })),
);
const AuthModal = lazy(() =>
  import("./components/AuthModal").then((m) => ({ default: m.AuthModal })),
);
const OpenUiModal = lazy(() =>
  import("./components/OpenUiModal").then((m) => ({ default: m.OpenUiModal })),
);

const CLOUD_CACHE_KEY = "cutout_cloud_cache_v1";
const AUTO_SYNC_GUARD_KEY = "cutout_lilyco_autosync_v1";
const PENDING_RECEIPT_KEY = "cutout_pending_receipt_v1";

function readCachedCloudCards(): CardItem[] {
  try {
    const raw = localStorage.getItem(CLOUD_CACHE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as CardItem[]) : [];
  } catch {
    return [];
  }
}

function shouldAutoSyncLilyco(): boolean {
  try {
    if (location.hostname !== "cutout.lilyco42.top") return false;
    const params = new URLSearchParams(location.search);
    if (params.has("account_error")) return false;
    if (sessionStorage.getItem(AUTO_SYNC_GUARD_KEY) === "1") return false;
    if (params.get("sso") === "1" || params.get("sync") === "1") return true;
    if (!document.referrer) return false;
    const refHost = new URL(document.referrer).hostname.toLowerCase();
    return refHost === "lilyco42.top" || refHost.endsWith(".lilyco42.top");
  } catch {
    return false;
  }
}

const HOT_TAGS = ["二次元", "发丝抠图", "电商主图", "漫画风", "手机离线", "透明PNG", "BiRefNet"];

export default function App() {
  const [cards, setCards] = useState<CardItem[]>(() => readCachedCloudCards());
  const [loading, setLoading] = useState<boolean>(() => readCachedCloudCards().length === 0);
  const [mode, setMode] = useState<"cloud" | "local">("cloud");
  const [query, setQuery] = useState("");
  const [activeTag, setActiveTag] = useState("");
  const [sort, setSort] = useState<"latest" | "popular">("latest");
  const [onlyBookmarked, setOnlyBookmarked] = useState(false);
  const [lang,setLang]=useState<Lang>(() => {
    try {const saved=localStorage.getItem("lyco.language"); if(saved==="en"||saved==="zh")return saved} catch {}
    return navigator.language.startsWith("zh")?"zh":"en"
  });
  const zh=lang==="zh";
  const [publishOpen, setPublishOpen] = useState(false);
  const [commentCard, setCommentCard] = useState<CardItem | null>(null);
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [compareOpen, setCompareOpen] = useState(false);
  const [currentUser, setCurrentUser] = useState<AuthUser | null>(null);
  const [authOpen, setAuthOpen] = useState(() => new URLSearchParams(location.search).has("account_error"));
  const [openUiOpen, setOpenUiOpen] = useState(false);
  const [lilycoLogin, setLilycoLogin] = useState(false);
  const [lilycoSession, setLilycoSession] = useState(false);
  const [membership, setMembership] = useState<{ active: boolean; tier: string; expires_at: number } | null>(null);
  const [receiptBanner, setReceiptBanner] = useState("");

  useEffect(() => {
    try {
      const url = new URL(location.href);
      const r = url.searchParams.get("receipt");
      if (r) {
        sessionStorage.setItem(PENDING_RECEIPT_KEY, r.trim());
        url.searchParams.delete("receipt");
        history.replaceState(null, "", url.pathname + url.search + url.hash);
      }
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    if (!currentUser) {
      setMembership(null);
      return;
    }
    let active = true;
    const claimPending = async () => {
      let pending = "";
      try {
        pending = sessionStorage.getItem(PENDING_RECEIPT_KEY) || "";
      } catch {
        pending = "";
      }
      if (pending) {
        try {
          const res = await fetch("/api/membership/claim", {
            method: "POST",
            credentials: "include",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ receipt: pending }),
          });
          const data = (await res.json().catch(() => null)) as {
            ok?: boolean;
            active?: boolean;
            tier?: string;
            expires_at?: number;
            message?: string;
          } | null;
          if (active && res.ok && data?.ok) {
            sessionStorage.removeItem(PENDING_RECEIPT_KEY);
            setMembership({
              active: Boolean(data.active),
              tier: data.tier || "pro",
              expires_at: Number(data.expires_at || 0),
            });
            setReceiptBanner("Cutout Pass Pro 会员已激活！");
            return;
          }
          if (active && data?.message) {
            setReceiptBanner(`会员激活提示：${data.message}`);
          }
        } catch {
          // fall through to status fetch
        }
      }
      fetch("/api/membership", { credentials: "include" })
        .then((r) =>
          r.ok
            ? (r.json() as Promise<{ ok?: boolean; active?: boolean; tier?: string; expires_at?: number }>)
            : null,
        )
        .then((d) => {
          if (active && d?.ok) {
            setMembership({
              active: Boolean(d.active),
              tier: d.tier || "free",
              expires_at: Number(d.expires_at || 0),
            });
          }
        })
        .catch(() => {});
    };
    void claimPending();
    return () => {
      active = false;
    };
  }, [currentUser]);

  useEffect(() => {
    fetch("/api/auth/session", { credentials: "include" })
      .then((r) =>
        r.ok
          ? (r.json() as Promise<{
              ok?: boolean;
              user?: AuthUser | null;
              lilyco?: boolean;
              linkedSession?: boolean;
            }>)
          : null,
      )
      .then((d) => {
        if (!d?.ok) return;
        const canLilyco = Boolean(d.lilyco) && location.hostname === "cutout.lilyco42.top";
        setLilycoLogin(canLilyco);
        setLilycoSession(Boolean(d.linkedSession));
        if (d.user) {
          setCurrentUser(d.user);
          return;
        }
        if (canLilyco && shouldAutoSyncLilyco()) {
          try {
            sessionStorage.setItem(AUTO_SYNC_GUARD_KEY, "1");
          } catch {
            // ignore storage errors
          }
          location.replace("/api/auth/lilyco/start");
        }
      })
      .catch(() => {});
  }, []);

  const handleLogout = async () => {
    const response = await fetch("/api/auth/logout", { method: "POST", credentials: "include" }).catch(() => null);
    if (!response?.ok || (await response.json<{ok?:boolean}>().catch(() => null))?.ok !== true) {
      window.alert("暂时无法退出，请稍后重试。");
      return;
    }
    setCurrentUser(null);
    setLilycoSession(false);
  };

  const load = useCallback(async () => {
    try {
      const res = await fetchCards({
        q: query.trim() || undefined,
        tag: activeTag || undefined,
        sort,
        bookmarked: onlyBookmarked,
      });
      setCards(res.items);
      setMode(res.mode);
      if (res.mode === "cloud" && !query.trim() && !activeTag && !onlyBookmarked && sort === "latest") {
        try {
          localStorage.setItem(CLOUD_CACHE_KEY, JSON.stringify(res.items.slice(0, 24)));
        } catch {
          // ignore quota errors
        }
      }
    } finally {
      setLoading(false);
    }
  }, [query, activeTag, sort, onlyBookmarked]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    document.documentElement.lang=zh?"zh-CN":"en";
    try{localStorage.setItem("lyco.language",lang)}catch{}
  }, [lang,zh]);

  const stats = useMemo(
    () => ({
      total: cards.length,
      likes: cards.reduce((s, c) => s + c.likes_count, 0),
    }),
    [cards],
  );

  const handleLike = async (id: string) => {
    if (!currentUser) {
      setAuthOpen(true);
      return;
    }
    const res = await toggleLike(id);
    setCards((prev) =>
      prev.map((c) => (c.id === id ? { ...c, liked: res.liked, likes_count: res.likes_count } : c)),
    );
  };

  const handleBookmark = async (id: string) => {
    if (!currentUser) {
      setAuthOpen(true);
      return;
    }
    const res = await toggleBookmark(id);
    setCards((prev) =>
      prev.map((c) =>
        c.id === id
          ? { ...c, bookmarked: res.bookmarked, bookmarks_count: res.bookmarks_count }
          : c,
      ),
    );
  };

  const compareCards = useMemo(
    () => cards.filter((c) => compareIds.includes(c.id)),
    [cards, compareIds],
  );

  const handleToggleCompare = (id: string) => {
    setCompareIds((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= 3) return [...prev.slice(1), id];
      return [...prev, id];
    });
  };

  const handlePublish = async (req: CreateCardReq) => {
    const item = await publishCard(req);
    setCards((prev) => [item, ...prev]);
  };

  return (
    <div className="flex min-h-dvh flex-col">
      {/* Sticky Top Header (MD3 Compact ~60-64px on mobile) */}
      <header className="sticky top-0 z-30 border-b border-[var(--border)] bg-[var(--background)]/92 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 px-3 py-1.5 lg:gap-3 lg:px-4 lg:py-2.5">
          <div className="flex min-w-0 flex-1 items-center justify-between gap-1 lg:flex-initial">
            <a className="flex min-w-0 items-center gap-2 text-sm font-semibold" href="https://lilyco42.top/" aria-label="Lilyco">
              <span className="grid size-8 shrink-0 place-items-center rounded-xl bg-[var(--primary)] text-lg text-[var(--primary-foreground)]">L</span>
              <h1 className="truncate">{zh?"抠图作品库":"Cutout Pass"}</h1>
            </a>
            <Shell app="cutout" lang={lang} onLang={setLang} nodes={[
              {id:"search",run:()=>requestAnimationFrame(()=>document.getElementById("cut-search")?.focus())},
              {id:"publish",run:()=>currentUser?setPublishOpen(true):setAuthOpen(true)},
              {id:"saved",run:()=>setOnlyBookmarked(v=>!v)},
              {id:"latest",run:()=>setSort("latest")},
              {id:"popular",run:()=>setSort("popular")},
              ...(!currentUser?[{id:"login",run:()=>setAuthOpen(true)}]:[]),
              {id:"openui",run:()=>setOpenUiOpen(true)}
            ]}/>
            {/* Mobile-only right compact actions */}
            <div className="flex shrink-0 items-center gap-1.5 lg:hidden">

              {currentUser ? (
                <button
                  type="button"
                  onClick={handleLogout}
                  title={`已登录 ${currentUser.username}，点击退出`}
                  className="inline-flex min-h-12 items-center gap-1 rounded-xl border border-[var(--border)] bg-[var(--secondary)] px-2.5 text-xs font-semibold text-[var(--foreground)]"
                >
                  <User className="h-3.5 w-3.5 text-[var(--gold-accent)]" />
                  <span className="max-w-[56px] truncate">{currentUser.username}</span>
                </button>
              ) : lilycoLogin ? (
                <a
                  href="/api/auth/lilyco/start"
                  className="inline-flex min-h-12 items-center gap-1 rounded-xl border border-[var(--border)] bg-[var(--secondary)] px-2.5 text-xs font-semibold text-[var(--primary)]"
                >
                  <ShieldCheck className="h-3.5 w-3.5" />
                  {zh?"登录":"Login"}
                </a>
              ) : (
                <button
                  type="button"
                  onClick={() => setAuthOpen(true)}
                  className="inline-flex min-h-12 items-center gap-1 rounded-xl border border-[var(--border)] bg-[var(--secondary)] px-2.5 text-xs font-semibold text-[var(--foreground)]"
                >
                  <LogIn className="h-3.5 w-3.5" />
                  {zh?"登录":"Login"}
                </button>
              )}
              <button
                type="button"
                onClick={() => (currentUser ? setPublishOpen(true) : setAuthOpen(true))}
                className="inline-flex min-h-12 items-center gap-1 rounded-xl bg-[var(--primary)] px-3 text-xs font-bold text-[var(--primary-foreground)]"
              >
                <Plus className="h-4 w-4" />
                {zh?"发布":"Post"}
              </button>
            </div>
          </div>

          {/* Search Input (desktop header center; mobile lives below header in main) */}
          <div className="relative hidden lg:block lg:min-w-[180px] lg:flex-1 lg:max-w-md">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[var(--muted-foreground)]" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              aria-label={zh?"搜索作品":"Search works"}
              placeholder={zh?"搜索作品、作者、模型或标签…":"Search works, creators, models or tags…"}
              className="h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--card)] pr-3 pl-9 text-sm text-[var(--foreground)] outline-none transition focus:border-[var(--primary)]"
            />
          </div>

          {/* Desktop Actions */}
          <div className="hidden shrink-0 items-center gap-2 lg:flex">
            <button
              type="button"
              onClick={() => setOnlyBookmarked((v) => !v)}
              className={`inline-flex min-h-10 items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold transition ${
                onlyBookmarked
                  ? "border-[var(--amber)] bg-amber-500/15 text-[var(--amber)]"
                  : "border-[var(--border)] bg-[var(--secondary)] text-[var(--foreground)]"
              }`}
            >
              <Bookmark className="h-3.5 w-3.5" />
              {zh?"收藏夹":"Favorites"}
            </button>

            {currentUser ? (
              <div className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--secondary)] px-3 text-xs font-semibold text-[var(--foreground)]">
                <User className="h-3.5 w-3.5 text-[var(--gold-accent)]" />
                <span className="max-w-[96px] truncate">{currentUser.username}</span>
                {membership?.active ? (
                  <span
                    title={`Cutout Pass Pro 有效期至 ${new Date(membership.expires_at * 1000).toLocaleDateString()}`}
                    className="inline-flex items-center gap-0.5 rounded-full bg-amber-500/20 px-2 py-0.5 text-xs font-bold text-amber-400"
                  >
                    <Sparkles className="h-3 w-3" />
                    PRO
                  </span>
                ) : (
                  <a
                    href="https://lilyco42.top/#/memberships?sku=cutout_pro"
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-0.5 rounded-full border border-amber-500/40 bg-amber-500/10 px-2 py-0.5 text-xs font-semibold text-amber-400 no-underline hover:bg-amber-500/20"
                  >
                    <Sparkles className="h-3 w-3" />
                    {zh ? "开通 Pro" : "Pro"}
                  </a>
                )}
                {lilycoSession ? (
                  <a
                    href="https://lilyco42.top/account/"
                    target="_blank"
                    rel="noreferrer"
                    title="Lilyco 统一账号已同步，前往账户中心"
                    className="inline-flex items-center gap-0.5 rounded-full border border-[#D4AF37]/35 bg-[#D4AF37]/15 px-1.5 py-0.5 text-xs font-semibold text-[#E6C875] no-underline"
                  >
                    <ShieldCheck className="h-3 w-3" />
                    已同步
                  </a>
                ) : (
                  lilycoLogin && (
                    <a
                      href="/api/auth/lilyco/start"
                      className="inline-flex items-center gap-0.5 rounded-full border border-[#D4AF37]/35 bg-[#D4AF37]/15 px-2 py-0.5 text-xs font-semibold text-[#E6C875] no-underline hover:brightness-110"
                    >
                      同步 Lilyco
                    </a>
                  )
                )}
                <button
                  type="button"
                  onClick={handleLogout}
                  title="退出登录"
                  className="ml-0.5 rounded p-0.5 text-[var(--muted-foreground)] hover:text-[var(--rose)]"
                >
                  <LogOut className="h-3.5 w-3.5" />
                </button>
              </div>
            ) : lilycoLogin ? (
              <div className="inline-flex items-center gap-1.5">
                <a
                  href="/api/auth/lilyco/start"
                  className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--secondary)] px-3 text-xs font-semibold text-[var(--primary)]"
                >
                  <ShieldCheck className="h-3.5 w-3.5" />
                  {zh?"Lilyco 登录":"Lilyco login"}
                </a>
                <button
                  type="button"
                  onClick={() => setAuthOpen(true)}
                  title="更多登录方式"
                  className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--secondary)] text-[var(--muted-foreground)] transition hover:border-[var(--primary)] hover:text-[var(--foreground)]"
                >
                  <LogIn className="h-3.5 w-3.5" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setAuthOpen(true)}
                className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--secondary)] px-3 text-xs font-semibold text-[var(--foreground)] transition hover:border-[var(--primary)]"
              >
                <LogIn className="h-3.5 w-3.5" />
                {zh?"登录":"Login"}
              </button>
            )}
            <button
              type="button"
              onClick={() => (currentUser ? setPublishOpen(true) : setAuthOpen(true))}
              className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-[var(--primary)] px-4 text-xs font-bold text-[var(--primary-foreground)] transition hover:brightness-105"
            >
              <Plus className="h-4 w-4" />
              {zh?"发布作品卡":"Publish"}
            </button>
          </div>
        </div>
      </header>

      {/* Non-sticky Search, Receipt Banner & Filter/Tag Bar (keeps sticky top bar <=64px on mobile) */}
      <div className="border-b border-[var(--border)] bg-[var(--background)]">
        <div className="mx-auto flex max-w-7xl flex-col gap-2 px-3 py-2 lg:px-4">
          <div className="relative w-full lg:hidden">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[var(--muted-foreground)]" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              id="cut-search"
              aria-label={zh?"搜索作品":"Search works"}
              placeholder={zh?"搜索作品、作者、模型或标签…":"Search works, creators, models or tags…"}
              className="min-h-12 w-full rounded-xl border border-[var(--border)] bg-[var(--card)] pr-3 pl-9 text-base text-[var(--foreground)] outline-none transition focus:border-[var(--primary)]"
            />
          </div>
          {receiptBanner && (
            <div className="flex items-center justify-between gap-2 rounded-xl border border-amber-500/35 bg-amber-500/15 px-3 py-2 text-xs font-medium text-amber-200">
              <span>{receiptBanner}</span>
              <button type="button" onClick={() => setReceiptBanner("")} className="min-h-10 px-2 underline">
                知道了
              </button>
            </div>
          )}
          <div className="flex items-center justify-between gap-2 flex-nowrap overflow-x-auto lg:flex-wrap lg:gap-3">
            <div className="flex min-w-0 flex-1 items-center gap-1.5">
              <button
                type="button"
                onClick={() => setOnlyBookmarked((v) => !v)}
                className={`inline-flex min-h-12 shrink-0 whitespace-nowrap items-center gap-1 rounded-full px-3 text-xs font-semibold transition lg:hidden ${
                  onlyBookmarked
                    ? "bg-amber-500/20 text-[var(--amber)]"
                    : "bg-[var(--secondary)] text-[var(--muted-foreground)]"
                }`}
              >
                <Bookmark className="h-3.5 w-3.5" />
                {zh?"收藏":"Saved"}
              </button>
              <select className="min-h-12 min-w-0 max-w-40 flex-1 rounded-xl bg-[var(--secondary)] px-2.5 text-sm xl:hidden" aria-label={zh?"筛选标签":"Filter by tag"} value={activeTag} onChange={e=>setActiveTag(e.target.value)}>
                <option value="">{zh?"全部":"All"} ({stats.total})</option>
                {HOT_TAGS.map(tag=><option value={tag} key={tag}>#{tag}</option>)}
              </select>
              <div className="hidden flex-wrap gap-1 xl:flex">
              <button
                type="button"
                onClick={() => setActiveTag("")}
                className={`whitespace-nowrap rounded-full px-3 py-1 text-xs font-semibold transition ${
                  !activeTag
                    ? "bg-[var(--primary)] text-[var(--primary-foreground)]"
                    : "bg-[var(--secondary)] text-[var(--muted-foreground)]"
                }`}
              >
                {zh?"全部":"All"} ({stats.total})
              </button>
              {HOT_TAGS.map((tag) => (
                <button
                  key={tag}
                  type="button"
                  onClick={() => setActiveTag((cur) => (cur === tag ? "" : tag))}
                  className={`whitespace-nowrap rounded-full px-3 py-1 text-xs font-semibold transition ${
                    activeTag === tag
                      ? "bg-[var(--primary)] text-[var(--primary-foreground)]"
                      : "bg-[var(--secondary)] text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
                  }`}
                >
                  #{tag}
                </button>
              ))}
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-1 text-xs">
              <button
                type="button"
                onClick={() => setSort("latest")}
                className={`inline-flex min-h-12 items-center gap-1 rounded-xl px-2.5 font-semibold lg:min-h-9 ${
                  sort === "latest"
                    ? "bg-[var(--secondary)] text-[var(--primary)]"
                    : "text-[var(--muted-foreground)]"
                }`}
              >
                <Sparkles className="h-3.5 w-3.5" />
                {zh?"最新":"Latest"}
              </button>
              <button
                type="button"
                onClick={() => setSort("popular")}
                className={`inline-flex min-h-12 items-center gap-1 rounded-xl px-2.5 font-semibold lg:min-h-9 ${
                  sort === "popular"
                    ? "bg-[var(--secondary)] text-[var(--rose)]"
                    : "text-[var(--muted-foreground)]"
                }`}
              >
                <Flame className="h-3.5 w-3.5" />
                {zh?"热门":"Popular"}
              </button>
              <span className="hidden rounded-md border border-[var(--border)] px-2 py-0.5 font-mono text-xs text-[var(--muted-foreground)] lg:inline">
                {mode === "cloud" ? "CF D1+R2" : "LOCAL DEMO"} · ♥ {stats.likes}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Pinterest Masonry Grid of 3D Metallic Flip Pass Cards */}
      <main tabIndex={-1} className="mx-auto w-full max-w-7xl flex-1 px-4 py-6">
        {loading && cards.length === 0 ? (
          <div className="grid grid-cols-1 items-start gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {[0, 1, 2, 3].map((n) => (
              <div
                key={n}
                className="pass-card-shell h-[410px] animate-pulse rounded-[var(--radius)]"
              />
            ))}
          </div>
        ) : cards.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[var(--border)] py-16 text-center">
            <p className="text-sm text-[var(--muted-foreground)]">
              当前筛选下暂无作品卡，点击右上角「发布作品卡」创建第一张吧！
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 items-start gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {cards.map((card) => (
              <FlipPassCard
                key={card.id}
                card={card}
                compared={compareIds.includes(card.id)}
                onToggleCompare={handleToggleCompare}
                onLike={handleLike}
                onBookmark={handleBookmark}
                onOpenComments={setCommentCard}
                onSelectTag={(t) => setActiveTag(t)}
              />
            ))}
          </div>
        )}
      </main>

      {/* Lilyco Unified Ecosystem Footer (OpenAPI 3.1 · OpenUI · lilyco-ui) */}
      <footer className="mt-8 border-t border-[var(--border)] bg-[var(--card)]/50 pb-[env(safe-area-inset-bottom)]">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-4 text-xs text-[var(--muted-foreground)]">
          <div className="flex items-center gap-2">
            <span className="font-mono font-semibold text-[var(--gold-accent)]">L42</span>
            <span>Cutout Pass · Lilyco 生态统一开发框架</span>
          </div>
          <div className="flex flex-wrap items-center gap-3 font-mono text-xs">
            <a href="/docs" target="_blank" rel="noreferrer" className="inline-flex items-center gap-0.5 hover:text-[var(--foreground)]">
              Scalar /docs <ArrowUpRight className="h-3 w-3" />
            </a>
            <a href="/openapi.json" target="_blank" rel="noreferrer" className="hover:text-[var(--foreground)]">
              /openapi.json
            </a>
            <button
              type="button"
              onClick={() => setOpenUiOpen(true)}
              className="inline-flex items-center gap-1 text-[var(--gold-accent)] hover:underline"
            >
              OpenUI 组件展示
            </button>
            <a href="/api/openui" target="_blank" rel="noreferrer" className="hover:text-[var(--foreground)]">
              /api/openui
            </a>
            <a href="/llms.txt" target="_blank" rel="noreferrer" className="hover:text-[var(--foreground)]">
              /llms.txt
            </a>
            <a
              href="https://github.com/Lyco-team/lilyco-ui"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-0.5 text-[var(--gold-accent)] hover:brightness-110"
            >
              @lyco-team/lilyco-ui <ArrowUpRight className="h-3 w-3" />
            </a>
          </div>
        </div>
      </footer>

      {compareCards.length > 0 && (
        <div className="fixed right-4 bottom-[calc(1rem+env(safe-area-inset-bottom))] left-4 z-40 mx-auto flex max-w-xl items-center justify-between gap-3 rounded-2xl border border-[var(--primary)] bg-[var(--card)]/95 px-4 py-3 shadow-2xl backdrop-blur-md">
          <div className="flex items-center gap-2 text-xs font-semibold">
            <Scale className="h-4 w-4 text-[var(--primary)]" />
            <span>
              已选 <strong>{compareCards.length}</strong>/3 张作品卡（模型 · 机型 · 耗时对比）
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setCompareIds([])}
              className="rounded-lg border border-[var(--border)] bg-[var(--secondary)] px-3 py-1.5 text-xs font-semibold"
            >
              清空
            </button>
            <button
              type="button"
              disabled={compareCards.length < 2}
              onClick={() => setCompareOpen(true)}
              className="rounded-lg bg-[var(--primary)] px-3.5 py-1.5 text-xs font-semibold text-[var(--primary-foreground)] disabled:opacity-45"
            >
              开始对比
            </button>
          </div>
        </div>
      )}

      <Suspense fallback={null}>
        {compareOpen && (
          <CompareModal
            cards={compareCards}
            open={compareOpen}
            onClose={() => setCompareOpen(false)}
            onRemove={(id) => setCompareIds((prev) => prev.filter((x) => x !== id))}
          />
        )}
        {publishOpen && (
          <PublishModal
            open={publishOpen}
            currentUser={currentUser}
            onClose={() => setPublishOpen(false)}
            onSubmit={handlePublish}
          />
        )}
        {authOpen && (
          <AuthModal
            open={authOpen}
            lilycoLogin={lilycoLogin}
            onClose={() => setAuthOpen(false)}
            onSuccess={(user) => setCurrentUser(user)}
          />
        )}
        {openUiOpen && (
          <OpenUiModal open={openUiOpen} onClose={() => setOpenUiOpen(false)} />
        )}
        {commentCard && (
          <CommentDrawer
            card={commentCard}
            currentUser={currentUser}
            onRequireLogin={() => setAuthOpen(true)}
            onClose={() => setCommentCard(null)}
            onCommentAdded={(cardId) =>
              setCards((prev) =>
                prev.map((c) => (c.id === cardId ? { ...c, comments_count: c.comments_count + 1 } : c)),
              )
            }
          />
        )}
      </Suspense>
    </div>
  );
}

import { lazy, Suspense, useCallback, useEffect, useMemo, useState } from "react";
import {
  ArrowUpRight,
  Bookmark,
  Code2,
  Flame,
  Layers,
  LogIn,
  LogOut,
  Moon,
  Plus,
  Scale,
  Search,
  ShieldCheck,
  Sparkles,
  Sun,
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
  const [dark, setDark] = useState(true);
  const [publishOpen, setPublishOpen] = useState(false);
  const [commentCard, setCommentCard] = useState<CardItem | null>(null);
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [compareOpen, setCompareOpen] = useState(false);
  const [currentUser, setCurrentUser] = useState<AuthUser | null>(null);
  const [authOpen, setAuthOpen] = useState(() => new URLSearchParams(location.search).has("account_error"));
  const [openUiOpen, setOpenUiOpen] = useState(false);
  const [lilycoLogin, setLilycoLogin] = useState(false);
  const [lilycoSession, setLilycoSession] = useState(false);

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
    document.documentElement.classList.toggle("dark", dark);
  }, [dark]);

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
      {/* Sticky Top Header (Mobile-first responsive + @lyco-team/lilyco-ui) */}
      <header className="sticky top-0 z-30 border-b border-[var(--border)] bg-[var(--background)]/90 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl flex-col gap-2 px-3 py-2.5 sm:flex-row sm:items-center sm:justify-between sm:gap-3 sm:px-4 sm:py-3">
          {/* Brand + Mobile Quick Actions Row */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2">
              <a
                href="https://lilyco42.top"
                target="_blank"
                rel="noreferrer"
                title="返回 Lilyco 主站"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-[#D4AF37]/40 bg-gradient-to-br from-[#141417] via-[#0B0B0D] to-[#1A1815] text-[11px] font-extrabold tracking-tight text-[#E6C875] no-underline shadow-inner transition hover:brightness-110 sm:h-9 sm:w-9 sm:text-xs"
              >
                L42
              </a>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 sm:gap-2">
                  <h1 className="m-0 truncate text-sm font-bold tracking-tight sm:text-base">
                    Cutout Pass
                  </h1>
                  <a
                    href="https://lilyco42.top"
                    target="_blank"
                    rel="noreferrer"
                    className="hidden rounded-full border border-[var(--border)] bg-[var(--secondary)] px-2 py-0.5 font-mono text-[10px] font-semibold text-[var(--gold-accent)] no-underline transition hover:border-[var(--primary)] md:inline"
                  >
                    lilyco42.top
                  </a>
                  <button
                    type="button"
                    onClick={() => setOpenUiOpen(true)}
                    className="inline-flex items-center gap-1 rounded-full border border-[#D4AF37]/35 bg-[#D4AF37]/12 px-2 py-0.5 font-mono text-[10px] font-semibold text-[var(--gold-accent)] transition hover:brightness-110"
                    title="打开 OpenUI 组件实时展示"
                  >
                    <Layers className="h-2.5 w-2.5" />
                    OpenUI
                  </button>
                  <a
                    href="/docs"
                    target="_blank"
                    rel="noreferrer"
                    className="hidden items-center gap-1 rounded-full border border-[var(--border)] bg-[var(--secondary)] px-2 py-0.5 font-mono text-[10px] font-semibold text-[var(--muted-foreground)] no-underline transition hover:border-[var(--primary)] hover:text-[var(--foreground)] lg:inline-flex"
                    title="OpenAPI 3.1 + Scalar 交互文档"
                  >
                    <Code2 className="h-3 w-3" />
                    OpenAPI
                  </a>
                </div>
                <p className="m-0 hidden text-[11px] text-[var(--muted-foreground)] sm:block">
                  Rembg 抠图月卡社区 · @lyco-team/lilyco-ui · 点击卡面 3D 翻面看参数
                </p>
              </div>
            </div>

            {/* Mobile-only right compact actions */}
            <div className="flex shrink-0 items-center gap-1.5 sm:hidden">
              <button
                type="button"
                onClick={() => setDark((d) => !d)}
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--secondary)] text-[var(--foreground)]"
                aria-label="切换深浅主题"
              >
                {dark ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
              </button>
              {currentUser ? (
                <button
                  type="button"
                  onClick={handleLogout}
                  title={`已登录 ${currentUser.username}，点击退出`}
                  className="inline-flex h-8 items-center gap-1 rounded-lg border border-[var(--border)] bg-[var(--secondary)] px-2 text-[11px] font-semibold text-[var(--foreground)]"
                >
                  <User className="h-3 w-3 text-[var(--gold-accent)]" />
                  <span className="max-w-[56px] truncate">{currentUser.username}</span>
                </button>
              ) : lilycoLogin ? (
                <a
                  href="/api/auth/lilyco/start"
                  className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#D4AF37]/45 bg-[#141417] px-2 text-[11px] font-semibold text-[#E6C875] no-underline"
                >
                  <ShieldCheck className="h-3 w-3" />
                  同步
                </a>
              ) : (
                <button
                  type="button"
                  onClick={() => setAuthOpen(true)}
                  className="inline-flex h-8 items-center gap-1 rounded-lg border border-[var(--border)] bg-[var(--secondary)] px-2 text-[11px] font-semibold text-[var(--foreground)]"
                >
                  <LogIn className="h-3 w-3" />
                  登录
                </button>
              )}
              <button
                type="button"
                onClick={() => (currentUser ? setPublishOpen(true) : setAuthOpen(true))}
                className="inline-flex h-8 items-center gap-1 rounded-lg bg-[var(--primary)] px-2.5 text-[11px] font-bold text-[var(--primary-foreground)]"
              >
                <Plus className="h-3.5 w-3.5" />
                发布
              </button>
            </div>
          </div>

          {/* Search Input (full-width on mobile, centered flex-1 on desktop) */}
          <div className="relative w-full sm:min-w-[180px] sm:flex-1 sm:max-w-md">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[var(--muted-foreground)]" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="搜索作品、作者、模型或标签…"
              className="h-9 w-full rounded-xl border border-[var(--border)] bg-[var(--card)] pr-3 pl-9 text-sm text-[var(--foreground)] outline-none transition focus:border-[var(--primary)] sm:h-10"
            />
          </div>

          {/* Desktop Actions */}
          <div className="hidden shrink-0 items-center gap-2 sm:flex">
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
              收藏夹
            </button>
            <button
              type="button"
              onClick={() => setDark((d) => !d)}
              className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--secondary)] text-[var(--foreground)] transition hover:border-[var(--primary)]"
              title="切换深浅主题"
            >
              {dark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
            {currentUser ? (
              <div className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--secondary)] px-3 text-xs font-semibold text-[var(--foreground)]">
                <User className="h-3.5 w-3.5 text-[var(--gold-accent)]" />
                <span className="max-w-[96px] truncate">{currentUser.username}</span>
                {lilycoSession ? (
                  <a
                    href="https://lilyco42.top/account/"
                    target="_blank"
                    rel="noreferrer"
                    title="Lilyco 统一账号已同步，前往账户中心"
                    className="inline-flex items-center gap-0.5 rounded-full border border-[#D4AF37]/35 bg-[#D4AF37]/15 px-1.5 py-0.5 text-[10px] font-semibold text-[#E6C875] no-underline"
                  >
                    <ShieldCheck className="h-2.5 w-2.5" />
                    已同步
                  </a>
                ) : (
                  lilycoLogin && (
                    <a
                      href="/api/auth/lilyco/start"
                      className="inline-flex items-center gap-0.5 rounded-full border border-[#D4AF37]/35 bg-[#D4AF37]/15 px-2 py-0.5 text-[10px] font-semibold text-[#E6C875] no-underline hover:brightness-110"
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
                  className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-[#D4AF37]/45 bg-gradient-to-r from-[#141417] via-[#1b1915] to-[#141417] px-3 text-xs font-semibold text-[#E6C875] no-underline shadow-sm transition hover:brightness-110"
                >
                  <ShieldCheck className="h-3.5 w-3.5" />
                  同步 Lilyco 账号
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
                登录
              </button>
            )}
            <button
              type="button"
              onClick={() => (currentUser ? setPublishOpen(true) : setAuthOpen(true))}
              className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-[var(--primary)] px-4 text-xs font-bold text-[var(--primary-foreground)] transition hover:brightness-105"
            >
              <Plus className="h-4 w-4" />
              发布作品卡
            </button>
          </div>
        </div>

        {/* Filter & Tag Bar */}
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 overflow-x-auto px-3 pb-2 sm:gap-3 sm:px-4 sm:pb-2.5">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setOnlyBookmarked((v) => !v)}
              className={`inline-flex whitespace-nowrap items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold transition sm:hidden ${
                onlyBookmarked
                  ? "bg-amber-500/20 text-[var(--amber)]"
                  : "bg-[var(--secondary)] text-[var(--muted-foreground)]"
              }`}
            >
              <Bookmark className="h-3 w-3" />
              收藏
            </button>
            <button
              type="button"
              onClick={() => setActiveTag("")}
              className={`whitespace-nowrap rounded-full px-3 py-1 text-xs font-semibold transition ${
                !activeTag
                  ? "bg-[var(--primary)] text-[var(--primary-foreground)]"
                  : "bg-[var(--secondary)] text-[var(--muted-foreground)]"
              }`}
            >
              全部 ({stats.total})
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

          <div className="flex shrink-0 items-center gap-1.5 text-xs">
            <button
              type="button"
              onClick={() => setSort("latest")}
              className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 font-semibold ${
                sort === "latest"
                  ? "bg-[var(--secondary)] text-[var(--primary)]"
                  : "text-[var(--muted-foreground)]"
              }`}
            >
              <Sparkles className="h-3.5 w-3.5" />
              最新
            </button>
            <button
              type="button"
              onClick={() => setSort("popular")}
              className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 font-semibold ${
                sort === "popular"
                  ? "bg-[var(--secondary)] text-[var(--rose)]"
                  : "text-[var(--muted-foreground)]"
              }`}
            >
              <Flame className="h-3.5 w-3.5" />
              热门
            </button>
            <span className="hidden rounded-md border border-[var(--border)] px-2 py-0.5 font-mono text-[10px] text-[var(--muted-foreground)] sm:inline">
              {mode === "cloud" ? "CF D1+R2" : "LOCAL DEMO"} · ♥ {stats.likes}
            </span>
          </div>
        </div>
      </header>

      {/* Pinterest Masonry Grid of 3D Metallic Flip Pass Cards */}
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6">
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
      <footer className="mt-8 border-t border-[var(--border)] bg-[var(--card)]/50">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-4 text-xs text-[var(--muted-foreground)]">
          <div className="flex items-center gap-2">
            <span className="font-mono font-semibold text-[var(--gold-accent)]">L42</span>
            <span>Cutout Pass · Lilyco 生态统一开发框架</span>
          </div>
          <div className="flex flex-wrap items-center gap-3 font-mono text-[11px]">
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
        <div className="fixed right-4 bottom-4 left-4 z-40 mx-auto flex max-w-xl items-center justify-between gap-3 rounded-2xl border border-[var(--primary)] bg-[var(--card)]/95 px-4 py-3 shadow-2xl backdrop-blur-md">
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

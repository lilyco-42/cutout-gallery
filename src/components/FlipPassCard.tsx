import { useEffect, useRef, useState } from "react";
import {
  Bookmark,
  Cpu,
  Download,
  Heart,
  MessageCircle,
  RotateCw,
  Scale,
  Smartphone,
  Sparkles,
  Timer,
} from "lucide-react";
import type { CardItem } from "../../shared/schema";

interface FlipPassCardProps {
  card: CardItem;
  priority?: boolean;
  compared: boolean;
  onToggleCompare: (id: string) => void;
  onLike: (id: string) => void;
  onBookmark: (id: string) => void;
  onOpenComments: (card: CardItem) => void;
  onSelectTag: (tag: string) => void;
}

const BACKDROP_CLASS: Record<CardItem["backdrop"], string> = {
  comic: "backdrop-comic",
  checkerboard: "backdrop-checkerboard",
  studio: "backdrop-studio",
  neon: "backdrop-neon",
};

export function formatElapsed(ms: number): string {
  if (!ms || ms <= 0) return "离线";
  return ms >= 1000 ? `${(ms / 1000).toFixed(2)}s` : `${ms}ms`;
}

export function FlipPassCard({
  card,
  compared,
  onToggleCompare,
  onLike,
  onBookmark,
  onOpenComments,
  onSelectTag,
}: FlipPassCardProps) {
  const [flipped, setFlipped] = useState(false);
  const [imgLoaded, setImgLoaded] = useState(false);
  const cardRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!flipped) return;
    const onOutside = (e: Event) => {
      if (cardRef.current && !cardRef.current.contains(e.target as Node)) {
        setFlipped(false);
      }
    };
    document.addEventListener("pointerdown", onOutside, true);
    document.addEventListener("click", onOutside, true);
    return () => {
      document.removeEventListener("pointerdown", onOutside, true);
      document.removeEventListener("click", onOutside, true);
    };
  }, [flipped]);

  const initials = (card.author_avatar || card.author_name.slice(0, 1) || "R").toUpperCase();
  const timeText = formatElapsed(card.elapsed_ms);
  const p = card.cutout_params;

  return (
    <article ref={cardRef} className={`flip-scene ${flipped ? "is-flipped" : ""}`}>
      {/* FRONT FACE: 银行卡 / VPN 月卡正面的视觉美学 */}
        <div
          aria-hidden={flipped}
          className={`flip-face pass-card-shell relative overflow-hidden rounded-[var(--radius)] ${
            compared ? "ring-2 ring-[var(--primary)]" : ""
          } ${flipped ? "pointer-events-none" : ""}`}
        >
          <div className="pass-sheen pointer-events-none absolute inset-0 z-10" />

          {/* 卡面顶部：序列号 + 模型 + 对比 + 翻面 */}
          <div className="relative z-20 flex items-center justify-between gap-1.5 border-b border-[var(--border)] px-3 py-2.5">
            <div className="flex items-center gap-1.5 min-w-0">
              <span className="inline-flex h-5 w-6 shrink-0 items-center justify-center rounded-[5px] border border-amber-400/40 bg-gradient-to-br from-amber-300/30 to-amber-500/15 text-[10px] font-bold text-amber-300">
                <Sparkles className="h-3 w-3" />
              </span>
              <span className="truncate font-mono text-[10.5px] font-semibold tracking-wider text-[var(--muted-foreground)]">
                {card.serial_no}
              </span>
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => onToggleCompare(card.id)}
                className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10.5px] font-semibold transition ${
                  compared
                    ? "border-[var(--primary)] bg-[var(--primary)] text-[var(--primary-foreground)]"
                    : "border-[var(--border)] bg-[var(--secondary)] text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
                }`}
                title="加入并排对比（模型/机型/耗时）"
              >
                <Scale className="h-3 w-3" />
                {compared ? "已选" : "对比"}
              </button>
              <button
                type="button"
                onClick={() => setFlipped(true)}
                className="inline-flex items-center gap-1 rounded-full border border-[var(--border)] bg-[var(--secondary)] px-2 py-0.5 text-[10.5px] font-semibold text-[var(--foreground)] transition hover:border-[var(--primary)]"
                title="翻转查看背面详细参数"
              >
                <RotateCw className="h-3 w-3" />
                背面
              </button>
            </div>
          </div>

          {/* 卡面主舞台：点击图片即可 3D 翻面 */}
          <div
            onClick={() => setFlipped(true)}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                setFlipped(true);
              }
            }}
            className={`relative cursor-pointer overflow-hidden px-3 py-4 ${BACKDROP_CLASS[card.backdrop]}`}
          >
            {!imgLoaded && (
              <div className="pointer-events-none absolute inset-3 animate-pulse rounded-xl bg-white/10" />
            )}
            <img
              src={card.image_url}
              alt={card.title}
              loading="lazy"
              fetchPriority="low"
              decoding="async"
              onLoad={() => setImgLoaded(true)}
              className={`mx-auto h-[290px] w-full object-contain transition-opacity duration-300 ${
                imgLoaded ? "opacity-100" : "opacity-0"
              }`}
            />
            <div className="pointer-events-none absolute right-2.5 bottom-2 left-2.5 flex items-center justify-between gap-1.5">
              <span className="truncate rounded-full bg-black/75 px-2 py-0.5 font-mono text-[10px] font-semibold text-sky-300">
                {card.model_id} · {timeText}
              </span>
              <span className="shrink-0 rounded-full bg-black/75 px-2 py-0.5 text-[10px] font-medium text-white/95">
                翻面 ↻
              </span>
            </div>
          </div>

          {/* 卡面底部：标题 + 机型摘要 + 作者 + 互动 */}
          <div className="relative z-20 flex flex-col gap-2 border-t border-[var(--border)] bg-[var(--card)]/95 px-3.5 py-3">
            <div>
              <h3 className="m-0 line-clamp-1 text-[14px] font-semibold text-[var(--foreground)]">
                {card.title}
              </h3>
              <div className="mt-0.5 flex items-center gap-1 text-[11px] text-[var(--muted-foreground)]">
                <Smartphone className="h-3 w-3 shrink-0" />
                <span className="truncate">{card.device_model}</span>
              </div>
            </div>

            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[var(--primary)] text-[11px] font-bold text-[var(--primary-foreground)]">
                  {initials}
                </div>
                <span className="truncate text-xs font-medium text-[var(--muted-foreground)]">
                  {card.author_name}
                </span>
              </div>

              <div className="flex items-center gap-0.5">
                <button
                  type="button"
                  onClick={() => onLike(card.id)}
                  className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold transition ${
                    card.liked
                      ? "bg-rose-500/15 text-[var(--rose)]"
                      : "text-[var(--muted-foreground)] hover:bg-[var(--secondary)]"
                  }`}
                >
                  <Heart className={`h-3.5 w-3.5 ${card.liked ? "fill-current" : ""}`} />
                  {card.likes_count}
                </button>
                <button
                  type="button"
                  onClick={() => onBookmark(card.id)}
                  className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold transition ${
                    card.bookmarked
                      ? "bg-amber-500/15 text-[var(--amber)]"
                      : "text-[var(--muted-foreground)] hover:bg-[var(--secondary)]"
                  }`}
                >
                  <Bookmark className={`h-3.5 w-3.5 ${card.bookmarked ? "fill-current" : ""}`} />
                  {card.bookmarks_count}
                </button>
                <button
                  type="button"
                  onClick={() => onOpenComments(card)}
                  className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-[var(--muted-foreground)] transition hover:bg-[var(--secondary)]"
                >
                  <MessageCircle className="h-3.5 w-3.5" />
                  {card.comments_count}
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* BACK FACE: 银行卡/月卡背面的完整跑分、机型与抠图参数（点击空白处即可翻回正面） */}
        <div
          aria-hidden={!flipped}
          onClick={(e) => {
            if (!(e.target as HTMLElement).closest("button, a")) {
              setFlipped(false);
            }
          }}
          className={`flip-back pass-card-shell flex cursor-pointer flex-col justify-between overflow-hidden rounded-[var(--radius)] ${
            flipped ? "" : "pointer-events-none"
          }`}
        >
          <div className="overflow-y-auto">
            <div className="flex items-center justify-between bg-black/80 px-3.5 py-2.5 text-white">
              <div className="flex items-center gap-1.5 font-mono text-[11px] tracking-wider text-sky-300">
                <Cpu className="h-3.5 w-3.5" />
                <span>PASS · {card.serial_no}</span>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => onToggleCompare(card.id)}
                  className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10.5px] font-semibold ${
                    compared ? "bg-sky-400 text-slate-950" : "bg-white/15 text-white"
                  }`}
                >
                  <Scale className="h-3 w-3" />
                  {compared ? "已选" : "对比"}
                </button>
                <button
                  type="button"
                  onClick={() => setFlipped(false)}
                  className="inline-flex items-center gap-1 rounded-full bg-white/15 px-2.5 py-0.5 text-[10.5px] font-medium text-white transition hover:bg-white/25"
                >
                  <RotateCw className="h-3 w-3" />
                  正面
                </button>
              </div>
            </div>

            <div className="flex flex-col gap-2.5 p-3.5">
              <div>
                <div className="text-[10.5px] font-semibold text-[var(--muted-foreground)]">
                  BY {card.author_name} · {new Date(card.created_at).toLocaleDateString("zh-CN")}
                </div>
                <h4 className="mt-0.5 text-[14.5px] font-bold text-[var(--foreground)]">
                  {card.title}
                </h4>
              </div>

              {/* 2×2 核心跑分参数格：模型 / 机型 / 耗时 / 分辨率 */}
              <div className="grid grid-cols-2 gap-1.5">
                <div className="rounded-lg border border-[var(--border)] bg-[var(--secondary)]/60 px-2.5 py-1.5">
                  <div className="text-[10px] text-[var(--muted-foreground)]">推理模型</div>
                  <div className="truncate font-mono text-xs font-bold text-[var(--primary)]">
                    {card.model_id}
                  </div>
                </div>
                <div className="rounded-lg border border-[var(--border)] bg-[var(--secondary)]/60 px-2.5 py-1.5">
                  <div className="flex items-center gap-1 text-[10px] text-[var(--muted-foreground)]">
                    <Timer className="h-2.5 w-2.5" />
                    实测耗时
                  </div>
                  <div className="truncate font-mono text-xs font-bold text-[var(--success)]">
                    {timeText}
                  </div>
                </div>
                <div className="col-span-2 rounded-lg border border-[var(--border)] bg-[var(--secondary)]/60 px-2.5 py-1.5">
                  <div className="text-[10px] text-[var(--muted-foreground)]">实测机型 / 平台</div>
                  <div className="truncate text-xs font-semibold text-[var(--foreground)]">
                    {card.device_model}
                  </div>
                </div>
                <div className="rounded-lg border border-[var(--border)] bg-[var(--secondary)]/60 px-2.5 py-1.5">
                  <div className="text-[10px] text-[var(--muted-foreground)]">输出分辨率</div>
                  <div className="truncate font-mono text-xs font-semibold text-[var(--foreground)]">
                    {card.resolution}
                  </div>
                </div>
                <div className="rounded-lg border border-[var(--border)] bg-[var(--secondary)]/60 px-2.5 py-1.5">
                  <div className="text-[10px] text-[var(--muted-foreground)]">抠图参数</div>
                  <div className="truncate font-mono text-[11px] font-semibold text-[var(--foreground)]">
                    {p.bg_hex === "transparent" ? "透明" : p.bg_hex}
                    {p.square ? " · 1:1" : ""}
                    {p.fg_ratio_pct ? ` · 主体${p.fg_ratio_pct}%` : ""}
                  </div>
                </div>
              </div>

              {/* 详细参数胶囊 */}
              <div className="flex flex-wrap gap-1 text-[10.5px]">
                <span className="rounded bg-[var(--secondary)] px-1.5 py-0.5 font-mono text-[var(--muted-foreground)]">
                  mode:{p.mode}
                </span>
                {typeof p.tolerance === "number" && (
                  <span className="rounded bg-[var(--secondary)] px-1.5 py-0.5 font-mono text-[var(--muted-foreground)]">
                    tol:{p.tolerance}
                  </span>
                )}
                {typeof p.feather === "number" && (
                  <span className="rounded bg-[var(--secondary)] px-1.5 py-0.5 font-mono text-[var(--muted-foreground)]">
                    feather:{p.feather}
                  </span>
                )}
                {p.rotate_deg > 0 && (
                  <span className="rounded bg-[var(--secondary)] px-1.5 py-0.5 font-mono text-[var(--muted-foreground)]">
                    rot:{p.rotate_deg}°
                  </span>
                )}
              </div>

              {/* 作品简介 */}
              <div className="rounded-lg border border-[var(--border)] bg-[var(--card)] p-2">
                <p className="m-0 line-clamp-3 text-xs leading-relaxed text-[var(--foreground)]">
                  {card.description || "使用 Rembg Studio 本地离线 ONNX 引擎生成。"}
                </p>
              </div>

              {/* 可点击标签筛选 */}
              {card.tags.length > 0 && (
                <div className="flex flex-wrap gap-1">
                  {card.tags.map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => {
                        onSelectTag(t);
                        setFlipped(false);
                      }}
                      className="rounded-full border border-[var(--border)] bg-[var(--secondary)] px-2 py-0.5 text-[10.5px] font-medium text-[var(--primary)] transition hover:border-[var(--primary)]"
                    >
                      #{t}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* 背面底部操作条 */}
          <div className="grid grid-cols-4 gap-1.5 border-t border-[var(--border)] bg-[var(--card)]/90 p-2">
            <button
              type="button"
              onClick={() => onLike(card.id)}
              className={`flex flex-col items-center justify-center rounded-lg py-1.5 text-[11px] font-semibold transition ${
                card.liked
                  ? "bg-rose-500/15 text-[var(--rose)]"
                  : "bg-[var(--secondary)] text-[var(--foreground)]"
              }`}
            >
              <Heart className={`mb-0.5 h-3.5 w-3.5 ${card.liked ? "fill-current" : ""}`} />
              {card.likes_count}
            </button>
            <button
              type="button"
              onClick={() => onBookmark(card.id)}
              className={`flex flex-col items-center justify-center rounded-lg py-1.5 text-[11px] font-semibold transition ${
                card.bookmarked
                  ? "bg-amber-500/15 text-[var(--amber)]"
                  : "bg-[var(--secondary)] text-[var(--foreground)]"
              }`}
            >
              <Bookmark className={`mb-0.5 h-3.5 w-3.5 ${card.bookmarked ? "fill-current" : ""}`} />
              {card.bookmarks_count}
            </button>
            <button
              type="button"
              onClick={() => onOpenComments(card)}
              className="flex flex-col items-center justify-center rounded-lg bg-[var(--secondary)] py-1.5 text-[11px] font-semibold text-[var(--foreground)]"
            >
              <MessageCircle className="mb-0.5 h-3.5 w-3.5" />
              评论({card.comments_count})
            </button>
            <a
              href={card.image_url}
              download={`${card.serial_no}.png`}
              className="flex flex-col items-center justify-center rounded-lg bg-[var(--primary)] py-1.5 text-[11px] font-semibold text-[var(--primary-foreground)] no-underline"
            >
              <Download className="mb-0.5 h-3.5 w-3.5" />
              原图
            </a>
          </div>
        </div>
    </article>
  );
}

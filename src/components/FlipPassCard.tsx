import { useState } from "react";
import {
  Bookmark,
  Cpu,
  Download,
  Heart,
  MessageCircle,
  RotateCw,
  Sparkles,
} from "lucide-react";
import type { CardItem } from "../../shared/schema";

interface FlipPassCardProps {
  card: CardItem;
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

const BACKDROP_LABEL: Record<CardItem["backdrop"], string> = {
  comic: "漫画网点",
  checkerboard: "透明棋盘格",
  studio: "展台柔光",
  neon: "霓虹暗夜",
};

export function FlipPassCard({
  card,
  onLike,
  onBookmark,
  onOpenComments,
  onSelectTag,
}: FlipPassCardProps) {
  const [flipped, setFlipped] = useState(false);

  const initials = (card.author_avatar || card.author_name.slice(0, 1) || "R").toUpperCase();
  const timeText =
    card.elapsed_ms > 0
      ? card.elapsed_ms >= 1000
        ? `${(card.elapsed_ms / 1000).toFixed(2)}s`
        : `${card.elapsed_ms}ms`
      : "离线";

  return (
    <article className="flip-scene mb-5 break-inside-avoid">
      <div className={`flip-inner ${flipped ? "is-flipped" : ""}`}>
        {/* FRONT FACE: 银行卡 / VPN 月卡正面的视觉美学 */}
        <div className="flip-face pass-card-shell relative overflow-hidden rounded-[var(--radius)]">
          <div className="pass-sheen pointer-events-none absolute inset-0 z-10" />

          {/* 卡面顶部：月卡标识 + 模型徽章 + 翻面按钮 */}
          <div className="relative z-20 flex items-center justify-between gap-2 border-b border-[var(--border)] px-3.5 py-2.5">
            <div className="flex items-center gap-2 min-w-0">
              <span className="inline-flex h-5 w-7 items-center justify-center rounded-[5px] border border-amber-400/40 bg-gradient-to-br from-amber-300/30 to-amber-500/15 text-[10px] font-bold text-amber-300">
                <Sparkles className="h-3 w-3" />
              </span>
              <span className="truncate font-mono text-[11px] font-semibold tracking-wider text-[var(--muted-foreground)]">
                {card.serial_no}
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="rounded-full bg-[var(--secondary)] px-2 py-0.5 font-mono text-[10.5px] font-semibold text-[var(--primary)]">
                {card.model_id}
              </span>
              <button
                type="button"
                onClick={() => setFlipped(true)}
                className="inline-flex items-center gap-1 rounded-full border border-[var(--border)] bg-[var(--secondary)] px-2 py-0.5 text-[11px] font-medium text-[var(--foreground)] transition hover:border-[var(--primary)]"
                title="翻转查看背面详情"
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
            <img
              src={card.image_url}
              alt={card.title}
              loading="lazy"
              className="mx-auto max-h-[380px] w-full object-contain drop-shadow-[0_14px_24px_rgba(0,0,0,0.45)] transition duration-300 hover:scale-[1.02]"
            />
            <span className="pointer-events-none absolute right-2.5 bottom-2 rounded-full bg-black/55 px-2 py-0.5 text-[10px] font-medium text-white/90 backdrop-blur-sm">
              点击翻面看参数 ↻
            </span>
          </div>

          {/* 卡面底部：作者头像 + 昵称 + 标题 + 快捷互动 */}
          <div className="relative z-20 flex flex-col gap-2.5 border-t border-[var(--border)] bg-[var(--card)]/95 px-3.5 py-3">
            <h3 className="m-0 line-clamp-1 text-[14px] font-semibold text-[var(--foreground)]">
              {card.title}
            </h3>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[var(--primary)] text-xs font-bold text-[var(--primary-foreground)]">
                  {initials}
                </div>
                <span className="truncate text-xs font-medium text-[var(--muted-foreground)]">
                  {card.author_name}
                </span>
              </div>

              <div className="flex items-center gap-1">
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

        {/* BACK FACE: 银行卡/月卡背面的高密度结构化参数与作品简介 */}
        <div className="flip-back pass-card-shell flex flex-col justify-between overflow-hidden rounded-[var(--radius)]">
          <div>
            {/* 磁条风格顶栏 */}
            <div className="flex items-center justify-between bg-black/80 px-3.5 py-2.5 text-white">
              <div className="flex items-center gap-1.5 font-mono text-[11px] tracking-wider text-sky-300">
                <Cpu className="h-3.5 w-3.5" />
                <span>PASS · {card.serial_no}</span>
              </div>
              <button
                type="button"
                onClick={() => setFlipped(false)}
                className="inline-flex items-center gap-1 rounded-full bg-white/15 px-2.5 py-0.5 text-[11px] font-medium text-white transition hover:bg-white/25"
              >
                <RotateCw className="h-3 w-3" />
                正面
              </button>
            </div>

            <div className="flex flex-col gap-3 p-3.5">
              <div>
                <div className="text-[11px] font-semibold text-[var(--muted-foreground)]">
                  作品标题 · BY {card.author_name}
                </div>
                <h4 className="mt-0.5 text-[15px] font-bold text-[var(--foreground)]">
                  {card.title}
                </h4>
              </div>

              {/* 2×2 参数网格（月卡参数区） */}
              <div className="grid grid-cols-2 gap-2">
                <div className="rounded-lg border border-[var(--border)] bg-[var(--secondary)]/60 px-2.5 py-2">
                  <div className="text-[10px] text-[var(--muted-foreground)]">推理模型</div>
                  <div className="truncate font-mono text-xs font-bold text-[var(--primary)]">
                    {card.model_id}
                  </div>
                </div>
                <div className="rounded-lg border border-[var(--border)] bg-[var(--secondary)]/60 px-2.5 py-2">
                  <div className="text-[10px] text-[var(--muted-foreground)]">耗时 / 分辨率</div>
                  <div className="truncate font-mono text-xs font-bold text-[var(--foreground)]">
                    {timeText} · {card.resolution}
                  </div>
                </div>
                <div className="rounded-lg border border-[var(--border)] bg-[var(--secondary)]/60 px-2.5 py-2">
                  <div className="text-[10px] text-[var(--muted-foreground)]">卡面底纹</div>
                  <div className="text-xs font-semibold text-[var(--foreground)]">
                    {BACKDROP_LABEL[card.backdrop]}
                  </div>
                </div>
                <div className="rounded-lg border border-[var(--border)] bg-[var(--secondary)]/60 px-2.5 py-2">
                  <div className="text-[10px] text-[var(--muted-foreground)]">发布时间</div>
                  <div className="text-xs font-semibold text-[var(--foreground)]">
                    {new Date(card.created_at).toLocaleDateString("zh-CN")}
                  </div>
                </div>
              </div>

              {/* 作品简介 */}
              <div className="rounded-lg border border-[var(--border)] bg-[var(--card)] p-2.5">
                <div className="mb-1 text-[10px] font-semibold text-[var(--muted-foreground)]">
                  作品说明 & 抠图参数笔记
                </div>
                <p className="m-0 line-clamp-4 text-xs leading-relaxed text-[var(--foreground)]">
                  {card.description || "作者未填写简介，使用 Rembg Studio 本地离线 ONNX 引擎生成。"}
                </p>
              </div>

              {/* 可点击标签筛选 */}
              {card.tags.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {card.tags.map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => {
                        onSelectTag(t);
                        setFlipped(false);
                      }}
                      className="rounded-full border border-[var(--border)] bg-[var(--secondary)] px-2.5 py-0.5 text-[11px] font-medium text-[var(--primary)] transition hover:border-[var(--primary)]"
                    >
                      #{t}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* 背面底部操作条 */}
          <div className="grid grid-cols-4 gap-1.5 border-t border-[var(--border)] bg-[var(--card)]/90 p-2.5">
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
      </div>
    </article>
  );
}

import { X, Zap } from "lucide-react";
import type { CardItem } from "../../shared/schema";
import { formatElapsed } from "./FlipPassCard";

interface CompareModalProps {
  cards: CardItem[];
  open: boolean;
  onClose: () => void;
  onRemove: (id: string) => void;
}

export function CompareModal({ cards, open, onClose, onRemove }: CompareModalProps) {
  if (!open || cards.length === 0) return null;

  const validTimes = cards.filter((c) => c.elapsed_ms > 0).map((c) => c.elapsed_ms);
  const fastest = validTimes.length > 0 ? Math.min(...validTimes) : -1;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="pass-card-shell max-h-[92dvh] w-full max-w-5xl overflow-y-auto rounded-2xl p-5">
        <div className="mb-4 flex items-center justify-between gap-2">
          <div>
            <h2 className="m-0 text-base font-bold">作品卡并排对比（模型 · 机型 · 耗时 · 参数）</h2>
            <p className="m-0 text-xs text-[var(--muted-foreground)]">
              同屏直观对比不同模型与手机/电脑设备的边缘效果和推理耗时
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-[var(--border)] bg-[var(--secondary)] p-1.5"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div
          className="grid gap-4"
          style={{ gridTemplateColumns: `repeat(${cards.length}, minmax(0, 1fr))` }}
        >
          {cards.map((c) => {
            const isFastest = fastest > 0 && c.elapsed_ms === fastest && cards.length > 1;
            const p = c.cutout_params;
            return (
              <div
                key={c.id}
                className="flex flex-col overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--card)]"
              >
                <div className="flex items-center justify-between border-b border-[var(--border)] px-3 py-2">
                  <span className="truncate font-mono text-xs font-bold text-[var(--primary)]">
                    {c.model_id}
                  </span>
                  <button
                    type="button"
                    onClick={() => onRemove(c.id)}
                    className="text-xs text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
                  >
                    移除
                  </button>
                </div>

                <div className="backdrop-checkerboard flex h-56 items-center justify-center p-3">
                  <img
                    src={c.image_url}
                    alt={c.title}
                    className="max-h-full max-w-full object-contain"
                  />
                </div>

                <div className="divide-y divide-[var(--border)] text-xs">
                  <div className="flex items-center justify-between px-3 py-2">
                    <span className="text-[var(--muted-foreground)]">实测耗时</span>
                    <span className="inline-flex items-center gap-1 font-mono font-bold text-[var(--success)]">
                      {isFastest && <Zap className="h-3.5 w-3.5 fill-current" />}
                      {formatElapsed(c.elapsed_ms)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2 px-3 py-2">
                    <span className="shrink-0 text-[var(--muted-foreground)]">实测机型</span>
                    <span className="truncate font-semibold">{c.device_model}</span>
                  </div>
                  <div className="flex items-center justify-between px-3 py-2">
                    <span className="text-[var(--muted-foreground)]">分辨率</span>
                    <span className="font-mono font-semibold">{c.resolution}</span>
                  </div>
                  <div className="flex items-center justify-between px-3 py-2">
                    <span className="text-[var(--muted-foreground)]">主体占比</span>
                    <span className="font-mono">
                      {typeof p.fg_ratio_pct === "number" ? `${p.fg_ratio_pct}%` : "—"}
                    </span>
                  </div>
                  <div className="flex items-center justify-between px-3 py-2">
                    <span className="text-[var(--muted-foreground)]">背景 / 构图</span>
                    <span className="font-mono">
                      {p.bg_hex === "transparent" ? "透明 PNG" : p.bg_hex}
                      {p.square ? " · 1:1" : ""}
                    </span>
                  </div>
                  <div className="flex items-center justify-between px-3 py-2">
                    <span className="text-[var(--muted-foreground)]">算法参数</span>
                    <span className="font-mono text-[11px]">
                      {p.mode}
                      {typeof p.tolerance === "number" ? ` / tol:${p.tolerance}` : ""}
                      {typeof p.feather === "number" ? ` / f:${p.feather}` : ""}
                    </span>
                  </div>
                  <div className="flex items-center justify-between px-3 py-2">
                    <span className="text-[var(--muted-foreground)]">作者</span>
                    <span className="truncate font-medium">{c.author_name}</span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

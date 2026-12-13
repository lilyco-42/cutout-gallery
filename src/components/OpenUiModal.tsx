import { useEffect, useState } from "react";
import { ArrowUpRight, Check, Code2, Copy, Eye, Layers, RefreshCw, Sparkles, X } from "lucide-react";

interface OpenUiResponse {
  ok: boolean;
  protocol: string;
  ui_kit: string;
  slot: string;
  streaming: boolean;
  source: string;
  stats?: {
    total_cards: number;
    total_likes: number;
    models: string[];
  };
}

interface ParsedCard {
  id: string;
  title: string;
  serial: string;
  holder: string;
  model: string;
  device: string;
  elapsed: string;
  image: string;
  likes: number;
}

function parseOpenUiCards(source: string): ParsedCard[] {
  const cards: ParsedCard[] = [];
  const lineRe = /^(card_\d+)\s*=\s*MetallicPassCard\((.+)\)$/;
  for (const rawLine of source.split("\n")) {
    const match = rawLine.trim().match(lineRe);
    if (!match) continue;
    const id = match[1];
    const body = match[2];
    const getStr = (key: string) => {
      const m = body.match(new RegExp(`${key}="((?:\\\\.|[^"\\\\])*)"`));
      if (!m) return "";
      try {
        return JSON.parse(`"${m[1]}"`) as string;
      } catch {
        return m[1];
      }
    };
    const likesMatch = body.match(/likes=(\d+)/);
    cards.push({
      id,
      title: getStr("title"),
      serial: getStr("serial"),
      holder: getStr("holder"),
      model: getStr("model"),
      device: getStr("device"),
      elapsed: getStr("elapsed"),
      image: getStr("image"),
      likes: likesMatch ? Number(likesMatch[1]) : 0,
    });
  }
  return cards;
}

interface OpenUiModalProps {
  open: boolean;
  onClose: () => void;
}

export function OpenUiModal({ open, onClose }: OpenUiModalProps) {
  const [data, setData] = useState<OpenUiResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [tab, setTab] = useState<"preview" | "source">("preview");
  const [copied, setCopied] = useState(false);

  const loadSnapshot = async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/openui?limit=6");
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = (await res.json()) as OpenUiResponse;
      setData(json);
    } catch (err) {
      setError(err instanceof Error ? err.message : "加载 OpenUI 视图失败");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (open && !data) {
      void loadSnapshot();
    }
  }, [open, data]);

  if (!open) return null;

  const cards = data ? parseOpenUiCards(data.source) : [];

  const handleCopy = async () => {
    if (!data?.source) return;
    try {
      await navigator.clipboard.writeText(data.source);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 p-0 backdrop-blur-md sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        className="lilyco-modal-shell flex max-h-[90dvh] w-full max-w-4xl flex-col overflow-hidden rounded-t-[24px] sm:rounded-[22px]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-2 border-b border-[var(--border)] px-4 py-3 sm:px-5">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-[#D4AF37]/40 bg-gradient-to-br from-[#141417] to-[#1A1815] text-[#E6C875]">
              <Layers className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h2 className="m-0 truncate text-sm font-bold text-[var(--foreground)] sm:text-base">
                  OpenUI 组件实时展示
                </h2>
                <span className="hidden rounded-full border border-[#D4AF37]/35 bg-[#D4AF37]/15 px-2 py-0.5 font-mono text-[10px] font-semibold text-[#E6C875] sm:inline">
                  {data?.protocol || "openui-lang/0.1"}
                </span>
              </div>
              <p className="m-0 truncate text-[11px] text-[var(--muted-foreground)]">
                实时解析 /api/openui 协议并映射至 @lyco-team/lilyco-ui 组件树
              </p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={() => void loadSnapshot()}
              disabled={loading}
              title="刷新 OpenUI 快照"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--secondary)] text-[var(--foreground)] transition hover:border-[var(--primary)] disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="关闭"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[var(--muted-foreground)] transition hover:bg-[var(--secondary)] hover:text-[var(--foreground)]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Mode Switcher */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] bg-[var(--secondary)]/40 px-4 py-2 sm:px-5">
          <div className="inline-flex rounded-xl bg-[var(--secondary)] p-1">
            <button
              type="button"
              onClick={() => setTab("preview")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1 text-xs font-semibold transition ${
                tab === "preview"
                  ? "bg-[var(--card)] text-[var(--foreground)] shadow-sm"
                  : "text-[var(--muted-foreground)]"
              }`}
            >
              <Eye className="h-3.5 w-3.5" />
              可视化组件 ({cards.length})
            </button>
            <button
              type="button"
              onClick={() => setTab("source")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1 text-xs font-semibold transition ${
                tab === "source"
                  ? "bg-[var(--card)] text-[var(--foreground)] shadow-sm"
                  : "text-[var(--muted-foreground)]"
              }`}
            >
              <Code2 className="h-3.5 w-3.5" />
              OpenUI Lang 源码
            </button>
          </div>

          <div className="flex items-center gap-2 text-[11px] font-mono">
            <a
              href="/docs"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-0.5 text-[var(--gold-accent)] hover:underline"
            >
              Scalar /docs <ArrowUpRight className="h-3 w-3" />
            </a>
            <a
              href="https://lyco-team.github.io/lilyco-ui/"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-0.5 text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
            >
              UI 工坊 <ArrowUpRight className="h-3 w-3" />
            </a>
          </div>
        </div>

        {/* Body */}
        <div className="min-h-0 flex-1 overflow-y-auto p-4 sm:p-5">
          {error ? (
            <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-4 text-xs text-rose-300">
              {error}
            </div>
          ) : loading && !data ? (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {[0, 1, 2].map((n) => (
                <div key={n} className="h-40 animate-pulse rounded-2xl bg-[var(--secondary)]" />
              ))}
            </div>
          ) : tab === "preview" ? (
            <div className="space-y-4">
              {/* Rendered MetricRow */}
              <div className="grid grid-cols-3 gap-2 sm:gap-3">
                <div className="rounded-xl border border-[var(--border)] bg-[var(--secondary)]/60 p-3">
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-[var(--muted-foreground)]">
                    作品卡数
                  </div>
                  <div className="mt-1 font-mono text-lg font-bold text-[var(--foreground)]">
                    {data?.stats?.total_cards ?? cards.length}
                  </div>
                </div>
                <div className="rounded-xl border border-[var(--border)] bg-[var(--secondary)]/60 p-3">
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-[var(--muted-foreground)]">
                    累计点赞
                  </div>
                  <div className="mt-1 font-mono text-lg font-bold text-[var(--gold-accent)]">
                    {data?.stats?.total_likes ?? 0}
                  </div>
                </div>
                <div className="rounded-xl border border-[var(--border)] bg-[var(--secondary)]/60 p-3">
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-[var(--muted-foreground)]">
                    UI 套件
                  </div>
                  <div className="mt-1 truncate font-mono text-xs font-bold text-[var(--foreground)] sm:text-sm">
                    {data?.ui_kit || "@lyco-team/lilyco-ui"}
                  </div>
                </div>
              </div>

              {/* Rendered MetallicPassCard Grid from OpenUI AST */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {cards.map((card) => (
                  <div
                    key={card.id}
                    className="group relative overflow-hidden rounded-2xl border border-[#D4AF37]/30 bg-gradient-to-br from-[#141417] via-[#0B0B0D] to-[#1A1815] p-3.5 text-[#F5F5F7] shadow-lg"
                  >
                    <div
                      aria-hidden="true"
                      className="animate-card-sheen pointer-events-none absolute inset-y-0 -left-1/2 w-1/2 bg-gradient-to-r from-transparent via-[#D4AF37]/12 to-transparent"
                    />
                    <div className="relative flex items-center justify-between gap-2 text-[10px]">
                      <span className="inline-flex items-center gap-1 font-mono font-semibold text-[#E6C875]">
                        <Sparkles className="h-3 w-3" />
                        {card.serial}
                      </span>
                      <span className="rounded-full border border-[#D4AF37]/30 bg-[#D4AF37]/15 px-2 py-0.5 font-mono text-[#E6C875]">
                        {card.model} · {card.elapsed}
                      </span>
                    </div>
                    <div className="relative my-2.5 flex h-28 items-center justify-center rounded-xl bg-black/45 p-2">
                      {card.image ? (
                        <img
                          src={card.image}
                          alt={card.title}
                          loading="lazy"
                          className="max-h-full max-w-full object-contain"
                        />
                      ) : null}
                    </div>
                    <div className="relative">
                      <div className="truncate text-xs font-bold">{card.title}</div>
                      <div className="mt-1 flex items-center justify-between text-[10px] text-[#F5F5F7]/65">
                        <span className="truncate">BY {card.holder}</span>
                        <span className="shrink-0 font-mono">♥ {card.likes}</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="relative">
              <button
                type="button"
                onClick={() => void handleCopy()}
                className="absolute top-2.5 right-2.5 inline-flex items-center gap-1 rounded-lg border border-[var(--border)] bg-[var(--card)] px-2.5 py-1 text-[11px] font-semibold text-[var(--foreground)] transition hover:border-[var(--primary)]"
              >
                {copied ? <Check className="h-3.5 w-3.5 text-[var(--success)]" /> : <Copy className="h-3.5 w-3.5" />}
                {copied ? "已复制" : "复制源码"}
              </button>
              <pre className="m-0 overflow-x-auto rounded-xl border border-[var(--border)] bg-[#0b0b0d] p-4 font-mono text-xs leading-relaxed text-[#e6e6eb]">
                {data?.source || ""}
              </pre>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

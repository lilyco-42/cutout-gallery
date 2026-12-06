import { useEffect, useState, type FormEvent } from "react";
import { Send, X } from "lucide-react";
import type { CardItem, CommentItem } from "../../shared/schema";
import { fetchComments, postComment } from "../lib/api";

interface CommentDrawerProps {
  card: CardItem | null;
  onClose: () => void;
  onCommentAdded: (cardId: string) => void;
}

export function CommentDrawer({ card, onClose, onCommentAdded }: CommentDrawerProps) {
  const [comments, setComments] = useState<CommentItem[]>([]);
  const [author, setAuthor] = useState("访客创作者");
  const [content, setContent] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!card) return;
    fetchComments(card.id).then(setComments);
  }, [card]);

  if (!card) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!content.trim() || busy) return;
    setBusy(true);
    try {
      const item = await postComment(card.id, author.trim() || "匿名", content.trim());
      setComments((prev) => [item, ...prev]);
      setContent("");
      onCommentAdded(card.id);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/60 backdrop-blur-xs">
      <div className="flex h-full w-full max-w-md flex-col border-l border-[var(--border)] bg-[var(--card)]">
        <div className="flex items-center justify-between border-b border-[var(--border)] px-4 py-3">
          <div className="min-w-0">
            <div className="truncate text-sm font-bold">{card.title}</div>
            <div className="font-mono text-[11px] text-[var(--muted-foreground)]">
              {card.serial_no} · {card.model_id} · 评论区
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-[var(--border)] bg-[var(--secondary)] p-1.5"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-3 overflow-y-auto p-4">
          {comments.length === 0 ? (
            <p className="py-10 text-center text-xs text-[var(--muted-foreground)]">
              还没有评论，来做第一个点评这张作品卡的人吧～
            </p>
          ) : (
            comments.map((c) => (
              <div
                key={c.id}
                className="rounded-xl border border-[var(--border)] bg-[var(--secondary)]/50 p-3"
              >
                <div className="mb-1 flex items-center justify-between text-xs">
                  <strong className="text-[var(--foreground)]">{c.author_name}</strong>
                  <span className="text-[10.5px] text-[var(--muted-foreground)]">
                    {new Date(c.created_at).toLocaleString("zh-CN")}
                  </span>
                </div>
                <p className="m-0 text-xs leading-relaxed text-[var(--foreground)]">{c.content}</p>
              </div>
            ))
          )}
        </div>

        <form
          onSubmit={handleSubmit}
          className="flex flex-col gap-2 border-t border-[var(--border)] p-3.5"
        >
          <input
            value={author}
            onChange={(e) => setAuthor(e.target.value)}
            placeholder="你的昵称"
            className="min-h-9 rounded-lg border border-[var(--border)] bg-[var(--background)] px-3 text-xs text-[var(--foreground)]"
          />
          <div className="flex gap-2">
            <input
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="点评这张作品卡的边缘、模型或风格…"
              className="min-h-10 flex-1 rounded-lg border border-[var(--border)] bg-[var(--background)] px-3 text-sm text-[var(--foreground)]"
            />
            <button
              type="submit"
              disabled={busy || !content.trim()}
              className="inline-flex min-h-10 items-center gap-1 rounded-lg bg-[var(--primary)] px-3.5 text-sm font-semibold text-[var(--primary-foreground)] disabled:opacity-50"
            >
              <Send className="h-3.5 w-3.5" />
              发送
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

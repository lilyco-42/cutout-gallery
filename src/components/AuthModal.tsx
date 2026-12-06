import { useState, type FormEvent } from "react";
import { LogIn, ShieldCheck, UserPlus, X } from "lucide-react";

export interface AuthUser {
  id: string;
  username: string;
}

interface AuthModalProps {
  open: boolean;
  onClose: () => void;
  onSuccess: (user: AuthUser) => void;
}

export function AuthModal({ open, onClose, onSuccess }: AuthModalProps) {
  const [mode, setMode] = useState<"login" | "register">("login");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  if (!open) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch(`/api/auth/${mode}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ username: username.trim(), password }),
      });
      const data = (await res.json()) as { ok?: boolean; user?: AuthUser; error?: string };
      if (!res.ok || !data.ok || !data.user) {
        throw new Error(data.error || "操作失败，请检查输入");
      }
      onSuccess(data.user);
      setUsername("");
      setPassword("");
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "网络错误");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="pass-card-shell w-full max-w-md rounded-2xl p-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 className="m-0 flex items-center gap-2 text-base font-bold text-[var(--foreground)]">
              <ShieldCheck className="h-4.5 w-4.5 text-[var(--primary)]" />
              Lilyco / Moji 统一账号
            </h2>
            <p className="mt-0.5 text-xs text-[var(--muted-foreground)]">
              与 moji.lilyco42.top 共享同一账号，全站免登互通
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-[var(--muted-foreground)] hover:bg-[var(--secondary)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mb-4 grid grid-cols-2 gap-1.5 rounded-xl bg-[var(--secondary)] p-1">
          <button
            type="button"
            onClick={() => {
              setMode("login");
              setError("");
            }}
            className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-semibold transition ${
              mode === "login"
                ? "bg-[var(--card)] text-[var(--foreground)] shadow-sm"
                : "text-[var(--muted-foreground)]"
            }`}
          >
            <LogIn className="h-3.5 w-3.5" />
            登录已有账号
          </button>
          <button
            type="button"
            onClick={() => {
              setMode("register");
              setError("");
            }}
            className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-semibold transition ${
              mode === "register"
                ? "bg-[var(--card)] text-[var(--foreground)] shadow-sm"
                : "text-[var(--muted-foreground)]"
            }`}
          >
            <UserPlus className="h-3.5 w-3.5" />
            注册新账号
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-3">
          <label className="flex flex-col gap-1 text-xs font-semibold">
            用户名（3–24 位字母、数字或下划线）
            <input
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              autoComplete="username"
              placeholder="例如 lilyco42"
              className="rounded-lg border border-[var(--border)] bg-[var(--card)] px-3 py-2 text-sm font-normal outline-none focus:border-[var(--primary)]"
            />
          </label>

          <label className="flex flex-col gap-1 text-xs font-semibold">
            密码{mode === "register" ? "（至少 12 位）" : ""}
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete={mode === "register" ? "new-password" : "current-password"}
              placeholder={mode === "register" ? "请输入至少 12 位密码" : "请输入密码"}
              className="rounded-lg border border-[var(--border)] bg-[var(--card)] px-3 py-2 text-sm font-normal outline-none focus:border-[var(--primary)]"
            />
          </label>

          {error && <p className="m-0 text-xs font-medium text-[var(--rose)]">{error}</p>}

          <button
            type="submit"
            disabled={loading}
            className="mt-1 rounded-xl bg-[var(--primary)] py-2.5 text-sm font-semibold text-[var(--primary-foreground)] transition hover:opacity-90 disabled:opacity-50"
          >
            {loading
              ? "连接 Supabase 账号库…"
              : mode === "login"
                ? "登录并同步 Moji 身份"
                : "注册 Lilyco 统一账号"}
          </button>
        </form>
      </div>
    </div>
  );
}

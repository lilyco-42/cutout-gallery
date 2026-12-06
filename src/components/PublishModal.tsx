import { useEffect, useState, type FormEvent } from "react";
import { Upload, X } from "lucide-react";
import type { BackdropStyle, CreateCardReq } from "../../shared/schema";
import { compressImageToWebp, detectBrowserDevice } from "../lib/device";
import type { AuthUser } from "./AuthModal";

interface PublishModalProps {
  open: boolean;
  currentUser?: AuthUser | null;
  initialImage?: string;
  initialModel?: string;
  initialResolution?: string;
  initialElapsedMs?: number;
  onClose: () => void;
  onSubmit: (req: CreateCardReq) => Promise<void>;
}

const MODELS = [
  "silueta",
  "u2netp",
  "u2net",
  "isnet-general-use",
  "isnet-anime",
  "u2net_human_seg",
  "u2net_cloth_seg",
  "birefnet-general-lite",
  "bria-rmbg-int8",
  "bria-rmbg",
  "birefnet-general",
  "birefnet-portrait",
];

const BACKDROPS: { id: BackdropStyle; label: string }[] = [
  { id: "comic", label: "漫画网点" },
  { id: "checkerboard", label: "透明棋盘格" },
  { id: "studio", label: "展台柔光" },
  { id: "neon", label: "霓虹暗夜" },
];

export function PublishModal({
  open,
  currentUser,
  initialImage = "",
  initialModel = "silueta",
  initialResolution = "1024×1024",
  initialElapsedMs = 0,
  onClose,
  onSubmit,
}: PublishModalProps) {
  const [title, setTitle] = useState("");
  const [author, setAuthor] = useState(currentUser?.username || "lilyco42");
  const [description, setDescription] = useState("");
  const [tagsRaw, setTagsRaw] = useState("二次元, 发丝抠图, 离线AI");
  const [modelId, setModelId] = useState(initialModel);
  const [deviceModel, setDeviceModel] = useState("正在自动识别设备…");
  const [elapsedMs, setElapsedMs] = useState(initialElapsedMs || 1200);
  const [backdrop, setBackdrop] = useState<BackdropStyle>("comic");
  const [imageBase64, setImageBase64] = useState(initialImage);
  const [resolution, setResolution] = useState(initialResolution);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    detectBrowserDevice().then((detected) => {
      if (active) setDeviceModel(detected);
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (currentUser?.username) {
      setAuthor(currentUser.username);
    }
  }, [currentUser]);

  if (!open) return null;

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    try {
      const { dataUrl, resolution: res } = await compressImageToWebp(file);
      setImageBase64(dataUrl);
      setResolution(res);
    } catch {
      setError("图片读取或压缩失败，请重试");
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    if (!imageBase64) {
      setError("请先选择一张抠图成品 PNG/WebP");
      return;
    }
    if (!title.trim()) {
      setError("请填写作品标题");
      return;
    }
    setSubmitting(true);
    try {
      const tags = tagsRaw
        .split(/[,，\s#]+/)
        .map((s) => s.trim())
        .filter(Boolean)
        .slice(0, 8);
      await onSubmit({
        title: title.trim(),
        description: description.trim(),
        author_name: author.trim() || "匿名创作者",
        author_avatar: (author.trim() || "R").slice(0, 1).toUpperCase(),
        image_base64: imageBase64,
        backdrop,
        model_id: modelId,
        device_model: deviceModel.trim() || "Unknown Device",
        resolution,
        elapsed_ms: Math.max(0, Number(elapsedMs) || 0),
        cutout_params: {
          mode: modelId === "no_std" ? "auto_border" : "onnx",
          bg_hex: "transparent",
          square: false,
          rotate_deg: 0,
        },
        tags,
      });
      setTitle("");
      setDescription("");
      setImageBase64("");
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "发布失败，请重试");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
      <div className="pass-card-shell max-h-[92dvh] w-full max-w-lg overflow-y-auto rounded-2xl p-5">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 className="m-0 text-base font-bold">发布抠图作品卡</h2>
            <p className="m-0 text-xs text-[var(--muted-foreground)]">
              正面展示成品，背面自动生成月卡参数与标签
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-[var(--border)] bg-[var(--secondary)] p-1.5 text-[var(--foreground)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-3.5">
          <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-[var(--border)] bg-[var(--secondary)]/50 p-4 text-center transition hover:border-[var(--primary)]">
            {imageBase64 ? (
              <img src={imageBase64} alt="预览" className="max-h-44 object-contain" />
            ) : (
              <>
                <Upload className="h-6 w-6 text-[var(--primary)]" />
                <span className="text-xs text-[var(--muted-foreground)]">
                  点击选择抠图 PNG / WebP（≤8 MB）
                </span>
              </>
            )}
            <input
              type="file"
              accept="image/png,image/webp,image/jpeg"
              hidden
              onChange={(e) => handleFile(e.target.files?.[0])}
            />
          </label>

          <div className="grid grid-cols-2 gap-3">
            <label className="flex flex-col gap-1 text-xs">
              <span className="text-[var(--muted-foreground)]">作品标题 *</span>
              <input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="例如：葵 · 发丝透明抠图"
                className="min-h-10 rounded-lg border border-[var(--border)] bg-[var(--card)] px-3 text-sm text-[var(--foreground)]"
              />
            </label>
            <label className="flex flex-col gap-1 text-xs">
              <span className="text-[var(--muted-foreground)]">作者昵称 *</span>
              <input
                value={author}
                onChange={(e) => setAuthor(e.target.value)}
                placeholder="lilyco42"
                className="min-h-10 rounded-lg border border-[var(--border)] bg-[var(--card)] px-3 text-sm text-[var(--foreground)]"
              />
            </label>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <label className="flex flex-col gap-1 text-xs">
              <span className="text-[var(--muted-foreground)]">使用模型</span>
              <select
                value={modelId}
                onChange={(e) => setModelId(e.target.value)}
                className="min-h-10 rounded-lg border border-[var(--border)] bg-[var(--card)] px-2.5 text-sm text-[var(--foreground)]"
              >
                {MODELS.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </label>
            <div className="flex flex-col gap-1 text-xs">
              <span className="text-[var(--muted-foreground)]">卡面底纹</span>
              <div className="grid grid-cols-2 gap-1.5">
                {BACKDROPS.map((b) => (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => setBackdrop(b.id)}
                    className={`rounded-lg border px-2 py-1.5 text-[11px] font-semibold ${
                      backdrop === b.id
                        ? "border-[var(--primary)] bg-[var(--primary)]/15 text-[var(--primary)]"
                        : "border-[var(--border)] bg-[var(--secondary)] text-[var(--foreground)]"
                    }`}
                  >
                    {b.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <label className="flex flex-col gap-1 text-xs">
              <span className="text-[var(--muted-foreground)]">实测机型 / 设备</span>
              <input
                value={deviceModel}
                onChange={(e) => setDeviceModel(e.target.value)}
                placeholder="例如：vivo V2230A / RTX 4060"
                className="min-h-10 rounded-lg border border-[var(--border)] bg-[var(--card)] px-3 text-sm text-[var(--foreground)]"
              />
            </label>
            <label className="flex flex-col gap-1 text-xs">
              <span className="text-[var(--muted-foreground)]">实测耗时 (ms)</span>
              <input
                type="number"
                min={0}
                value={elapsedMs}
                onChange={(e) => setElapsedMs(Number(e.target.value))}
                className="min-h-10 rounded-lg border border-[var(--border)] bg-[var(--card)] px-3 font-mono text-sm text-[var(--foreground)]"
              />
            </label>
          </div>

          <label className="flex flex-col gap-1 text-xs">
            <span className="text-[var(--muted-foreground)]">风格标签（逗号分隔）</span>
            <input
              value={tagsRaw}
              onChange={(e) => setTagsRaw(e.target.value)}
              placeholder="二次元, 电商主图, 发丝抠图"
              className="min-h-10 rounded-lg border border-[var(--border)] bg-[var(--card)] px-3 text-sm text-[var(--foreground)]"
            />
          </label>

          <label className="flex flex-col gap-1 text-xs">
            <span className="text-[var(--muted-foreground)]">背面简介 / 参数笔记</span>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={3}
              placeholder="写写你的抠图心得、设备耗时或二次创作用途…"
              className="rounded-lg border border-[var(--border)] bg-[var(--card)] p-2.5 text-sm text-[var(--foreground)]"
            />
          </label>

          {error && <p className="m-0 text-xs font-medium text-[var(--rose)]">{error}</p>}

          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="min-h-10 rounded-xl border border-[var(--border)] bg-[var(--secondary)] px-4 text-sm font-semibold"
            >
              取消
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="min-h-10 rounded-xl bg-[var(--primary)] px-5 text-sm font-semibold text-[var(--primary-foreground)] disabled:opacity-50"
            >
              {submitting ? "发布中…" : "生成作品卡并发布"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

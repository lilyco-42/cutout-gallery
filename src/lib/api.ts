import type { CardItem, CommentItem, CreateCardReq } from "../../shared/schema";

const CLIENT_KEY = "cutout_gallery_client_id";
const LOCAL_CARDS_KEY = "cutout_gallery_local_cards_v2";
const LOCAL_COMMENTS_KEY = "cutout_gallery_local_comments_v1";

function getClientId(): string {
  let id = localStorage.getItem(CLIENT_KEY);
  if (!id) {
    id = "u_" + Math.random().toString(36).slice(2, 12);
    localStorage.setItem(CLIENT_KEY, id);
  }
  return id;
}

function makeSvgDemo(bgA: string, bgB: string, label: string, emoji: string): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="520" height="620" viewBox="0 0 520 620">
    <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="${bgA}"/><stop offset="100%" stop-color="${bgB}"/></linearGradient></defs>
    <rect x="95" y="110" width="330" height="390" rx="48" fill="url(#g)" stroke="rgba(255,255,255,0.45)" stroke-width="4"/>
    <circle cx="260" cy="275" r="95" fill="rgba(255,255,255,0.22)"/>
    <text x="260" y="302" text-anchor="middle" font-size="96">${emoji}</text>
    <text x="260" y="455" text-anchor="middle" font-family="sans-serif" font-weight="700" font-size="28" fill="#ffffff">${label}</text>
  </svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

const SEED_CARDS: CardItem[] = [
  {
    id: "seed-kui-01",
    serial_no: "LYC-2042",
    title: "葵 · 粉发少女发丝透明抠图",
    description:
      "使用 Rembg Studio 安卓版（vivo V2230A）离线加载 silueta.onnx，2.17 秒直出无损透明 PNG。发丝、笔尖与衣领边缘非常干净，配合漫画网点卡面很有收藏感。",
    author_name: "lilyco42",
    author_avatar: "L",
    image_url: "/demo/kui-cutout.png",
    backdrop: "comic",
    model_id: "silueta",
    device_model: "vivo V2230A (ARM64 · Android 13)",
    resolution: "736×929",
    elapsed_ms: 2170,
    cutout_params: {
      mode: "onnx",
      bg_hex: "transparent",
      square: false,
      rotate_deg: 0,
      fg_ratio_pct: 78,
    },
    tags: ["二次元", "发丝抠图", "漫画风", "手机离线"],
    likes_count: 42,
    bookmarks_count: 19,
    comments_count: 2,
    liked: false,
    bookmarked: false,
    created_at: Date.now() - 1000 * 60 * 35,
  },
  {
    id: "seed-sneaker-02",
    serial_no: "LYC-8816",
    title: "潮牌礼盒 · 1:1 电商白底主图",
    description:
      "纯 Rust no_std + isnet-general-use 1024px 高清模式，自动裁切主体并居中留白 10%，一键生成淘宝/京东标准方图主图。",
    author_name: "MomoDesign",
    author_avatar: "M",
    image_url: makeSvgDemo("#f43f5e", "#fb923c", "LIMITED EDITION", "👟"),
    backdrop: "studio",
    model_id: "isnet-general-use",
    device_model: "Linux x86_64 CPU (8 Threads)",
    resolution: "1200×1200",
    elapsed_ms: 890,
    cutout_params: {
      mode: "onnx",
      bg_hex: "#ffffff",
      square: true,
      rotate_deg: 0,
      fg_ratio_pct: 64,
    },
    tags: ["电商主图", "1:1方图", "白底"],
    likes_count: 28,
    bookmarks_count: 14,
    comments_count: 1,
    liked: false,
    bookmarked: false,
    created_at: Date.now() - 1000 * 60 * 120,
  },
  {
    id: "seed-cyber-03",
    serial_no: "LYC-5109",
    title: "赛博机械猫 · 霓虹暗夜卡面",
    description:
      "BiRefNet 轻量通用版 1024px 推理，保留透明发光边缘，背面记录了完整模型参数与风格说明，翻转即可查参数。",
    author_name: "KuroNeko",
    author_avatar: "K",
    image_url: makeSvgDemo("#6366f1", "#06b6d4", "CYBER NEKO", "🐱"),
    backdrop: "neon",
    model_id: "birefnet-general-lite",
    device_model: "Windows 11 x86_64 (ORT 1.22)",
    resolution: "1024×1024",
    elapsed_ms: 1420,
    cutout_params: {
      mode: "onnx",
      bg_hex: "transparent",
      square: false,
      rotate_deg: 0,
      fg_ratio_pct: 52,
    },
    tags: ["赛博朋克", "二次元", "BiRefNet"],
    likes_count: 35,
    bookmarks_count: 21,
    comments_count: 0,
    liked: false,
    bookmarked: false,
    created_at: Date.now() - 1000 * 60 * 240,
  },
  {
    id: "seed-anime-04",
    serial_no: "LYC-3094",
    title: "手绘立绘 · 无损棋盘格透明通道",
    description:
      "isnet-anime 专精动漫线稿与渐变头发抠图，导入透明 PNG 直接进剪映/PS 二创。",
    author_name: "SoraSketch",
    author_avatar: "S",
    image_url: makeSvgDemo("#10b981", "#3b82f6", "ANIME CUTOUT", "🎨"),
    backdrop: "checkerboard",
    model_id: "u2netp",
    device_model: "vivo V2230A (ARM64 · Android 13)",
    resolution: "736×929",
    elapsed_ms: 1195,
    cutout_params: {
      mode: "onnx",
      bg_hex: "transparent",
      square: false,
      rotate_deg: 0,
      fg_ratio_pct: 79,
    },
    tags: ["动漫立绘", "透明PNG", "手机离线"],
    likes_count: 19,
    bookmarks_count: 9,
    comments_count: 0,
    liked: false,
    bookmarked: false,
    created_at: Date.now() - 1000 * 60 * 400,
  },
];

const SEED_COMMENTS: Record<string, CommentItem[]> = {
  "seed-kui-01": [
    {
      id: "c-1",
      card_id: "seed-kui-01",
      author_name: "扯你双马尾",
      content: "正反面月卡翻面太有质感了！正面看成图干净，背面看模型和耗时一目了然。",
      created_at: Date.now() - 1000 * 60 * 20,
    },
    {
      id: "c-2",
      card_id: "seed-kui-01",
      author_name: "lilyco42",
      content: "手机离线 2 秒出的图，发丝保留得比预期好很多～",
      created_at: Date.now() - 1000 * 60 * 10,
    },
  ],
  "seed-sneaker-02": [
    {
      id: "c-3",
      card_id: "seed-sneaker-02",
      author_name: "电商老张",
      content: "1:1 留白白底太省事了，直接上淘宝主图！",
      created_at: Date.now() - 1000 * 60 * 50,
    },
  ],
};

function readLocalCards(): CardItem[] {
  try {
    const raw = localStorage.getItem(LOCAL_CARDS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch {
    // ignore
  }
  localStorage.setItem(LOCAL_CARDS_KEY, JSON.stringify(SEED_CARDS));
  return [...SEED_CARDS];
}

function writeLocalCards(cards: CardItem[]) {
  localStorage.setItem(LOCAL_CARDS_KEY, JSON.stringify(cards));
}

function readLocalComments(cardId: string): CommentItem[] {
  try {
    const raw = localStorage.getItem(LOCAL_COMMENTS_KEY);
    const map: Record<string, CommentItem[]> = raw ? JSON.parse(raw) : SEED_COMMENTS;
    return map[cardId] || [];
  } catch {
    return SEED_COMMENTS[cardId] || [];
  }
}

function appendLocalComment(cardId: string, item: CommentItem) {
  let map: Record<string, CommentItem[]> = { ...SEED_COMMENTS };
  try {
    const raw = localStorage.getItem(LOCAL_COMMENTS_KEY);
    if (raw) map = JSON.parse(raw);
  } catch {
    // ignore
  }
  map[cardId] = [item, ...(map[cardId] || [])];
  localStorage.setItem(LOCAL_COMMENTS_KEY, JSON.stringify(map));
}

export async function fetchCards(params: {
  q?: string;
  tag?: string;
  model?: string;
  sort?: "latest" | "popular";
  bookmarked?: boolean;
}): Promise<{ items: CardItem[]; mode: "cloud" | "local" }> {
  const qs = new URLSearchParams();
  if (params.q) qs.set("q", params.q);
  if (params.tag) qs.set("tag", params.tag);
  if (params.model) qs.set("model", params.model);
  if (params.sort) qs.set("sort", params.sort);
  if (params.bookmarked) qs.set("bookmarked", "1");

  try {
    const res = await fetch(`/api/cards?${qs.toString()}`, {
      credentials: "include",
      headers: { "X-Client-Id": getClientId() },
    });
    if (res.ok) {
      const data = (await res.json()) as { ok: boolean; items: CardItem[] };
      if (data.ok && Array.isArray(data.items) && data.items.length > 0) {
        return { items: data.items, mode: "cloud" };
      }
    }
  } catch {
    // fallback to local store in pure Vite dev mode
  }

  let items = readLocalCards();
  if (params.bookmarked) items = items.filter((i) => i.bookmarked);
  if (params.model) items = items.filter((i) => i.model_id === params.model);
  if (params.tag) items = items.filter((i) => i.tags.includes(params.tag!));
  if (params.q) {
    const q = params.q.toLowerCase();
    items = items.filter(
      (i) =>
        i.title.toLowerCase().includes(q) ||
        i.author_name.toLowerCase().includes(q) ||
        i.description.toLowerCase().includes(q) ||
        i.tags.some((t) => t.toLowerCase().includes(q)),
    );
  }
  if (params.sort === "popular") {
    items = [...items].sort((a, b) => b.likes_count - a.likes_count);
  } else {
    items = [...items].sort((a, b) => b.created_at - a.created_at);
  }
  return { items, mode: "local" };
}

export async function publishCard(req: CreateCardReq): Promise<CardItem> {
  try {
    const res = await fetch("/api/cards", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Client-Id": getClientId(),
      },
      body: JSON.stringify(req),
    });
    if (res.ok) {
      const data = (await res.json()) as { ok: boolean; item: CardItem };
      if (data.ok) return data.item;
    }
  } catch {
    // fallback to local store
  }

  const item: CardItem = {
    id: "loc-" + Math.random().toString(36).slice(2, 10),
    serial_no: `LYC-${Math.floor(1000 + Math.random() * 9000)}`,
    title: req.title,
    description: req.description,
    author_name: req.author_name,
    author_avatar: req.author_avatar || req.author_name.slice(0, 1).toUpperCase(),
    image_url: req.image_base64,
    backdrop: req.backdrop,
    model_id: req.model_id,
    device_model: req.device_model,
    resolution: req.resolution,
    elapsed_ms: req.elapsed_ms,
    cutout_params: req.cutout_params,
    tags: req.tags,
    likes_count: 1,
    bookmarks_count: 0,
    comments_count: 0,
    liked: true,
    bookmarked: false,
    created_at: Date.now(),
  };
  const all = [item, ...readLocalCards()];
  writeLocalCards(all);
  return item;
}

export async function toggleLike(cardId: string): Promise<{ liked: boolean; likes_count: number }> {
  try {
    const res = await fetch(`/api/cards/${cardId}/like`, {
      method: "POST",
      credentials: "include",
      headers: { "X-Client-Id": getClientId() },
    });
    if (res.ok) {
      const data = (await res.json()) as { liked: boolean; likes_count: number };
      return data;
    }
  } catch {
    // local fallback
  }
  const cards = readLocalCards();
  const target = cards.find((c) => c.id === cardId);
  if (target) {
    target.liked = !target.liked;
    target.likes_count = Math.max(0, target.likes_count + (target.liked ? 1 : -1));
    writeLocalCards(cards);
    return { liked: target.liked, likes_count: target.likes_count };
  }
  return { liked: false, likes_count: 0 };
}

export async function toggleBookmark(
  cardId: string,
): Promise<{ bookmarked: boolean; bookmarks_count: number }> {
  try {
    const res = await fetch(`/api/cards/${cardId}/bookmark`, {
      method: "POST",
      credentials: "include",
      headers: { "X-Client-Id": getClientId() },
    });
    if (res.ok) {
      const data = (await res.json()) as { bookmarked: boolean; bookmarks_count: number };
      return data;
    }
  } catch {
    // local fallback
  }
  const cards = readLocalCards();
  const target = cards.find((c) => c.id === cardId);
  if (target) {
    target.bookmarked = !target.bookmarked;
    target.bookmarks_count = Math.max(
      0,
      target.bookmarks_count + (target.bookmarked ? 1 : -1),
    );
    writeLocalCards(cards);
    return { bookmarked: target.bookmarked, bookmarks_count: target.bookmarks_count };
  }
  return { bookmarked: false, bookmarks_count: 0 };
}

export async function fetchComments(cardId: string): Promise<CommentItem[]> {
  try {
    const res = await fetch(`/api/cards/${cardId}/comments`);
    if (res.ok) {
      const data = (await res.json()) as { ok: boolean; items: CommentItem[] };
      if (data.ok) return data.items;
    }
  } catch {
    // local fallback
  }
  return readLocalComments(cardId);
}

export async function postComment(
  cardId: string,
  author_name: string,
  content: string,
): Promise<CommentItem> {
  try {
    const res = await fetch(`/api/cards/${cardId}/comments`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ author_name, content }),
    });
    if (res.ok) {
      const data = (await res.json()) as { ok: boolean; item: CommentItem };
      if (data.ok) return data.item;
    }
  } catch {
    // local fallback
  }
  const item: CommentItem = {
    id: "lc-" + Math.random().toString(36).slice(2, 10),
    card_id: cardId,
    author_name,
    content,
    created_at: Date.now(),
  };
  appendLocalComment(cardId, item);
  const cards = readLocalCards();
  const target = cards.find((c) => c.id === cardId);
  if (target) {
    target.comments_count += 1;
    writeLocalCards(cards);
  }
  return item;
}

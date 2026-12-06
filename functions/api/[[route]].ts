import { Hono } from "hono";
import { cors } from "hono/cors";
import { handle } from "hono/cloudflare-pages";
import {
  CreateCardReqSchema,
  CreateCommentReqSchema,
  type BackdropStyle,
  type CardItem,
  type CommentItem,
} from "../../shared/schema";

interface Env {
  DB: D1Database;
  MEDIA: R2Bucket;
}

interface CardRow {
  id: string;
  serial_no: string;
  title: string;
  description: string;
  author_name: string;
  author_avatar: string;
  image_url: string;
  backdrop: string;
  model_id: string;
  device_model?: string;
  resolution: string;
  elapsed_ms: number;
  cutout_params_json?: string;
  tags_json: string;
  likes_count: number;
  bookmarks_count: number;
  comments_count: number;
  created_at: number;
}

const app = new Hono<{ Bindings: Env }>().basePath("/api");

app.use(
  "/*",
  cors({
    origin: "*",
    allowMethods: ["GET", "POST", "OPTIONS"],
    allowHeaders: ["Content-Type", "X-Client-Id"],
  }),
);

function parseClientId(header: string | undefined): string {
  const clean = (header || "anon").replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 48);
  return clean || "anon";
}

function decodeDataUrl(input: string): { mime: string; bytes: Uint8Array } | null {
  const match = input.match(/^data:(image\/(?:png|webp|jpeg));base64,(.+)$/s);
  if (!match) return null;
  const mime = match[1];
  const raw = atob(match[2].replace(/\s+/g, ""));
  const bytes = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) {
    bytes[i] = raw.charCodeAt(i);
  }
  return { mime, bytes };
}

function rowToCard(
  row: CardRow,
  likedSet: Set<string>,
  bookmarkedSet: Set<string>,
): CardItem {
  let tags: string[] = [];
  try {
    const parsed = JSON.parse(row.tags_json);
    if (Array.isArray(parsed)) {
      tags = parsed.filter((x): x is string => typeof x === "string");
    }
  } catch {
    tags = [];
  }
  const backdrop = (
    ["comic", "checkerboard", "studio", "neon"].includes(row.backdrop)
      ? row.backdrop
      : "comic"
  ) as BackdropStyle;
  let cutoutParams = { mode: "onnx", bg_hex: "transparent", square: false, rotate_deg: 0 };
  if (row.cutout_params_json) {
    try {
      const parsed = JSON.parse(row.cutout_params_json);
      if (parsed && typeof parsed === "object") {
        cutoutParams = { ...cutoutParams, ...parsed };
      }
    } catch {
      // keep default
    }
  }
  return {
    id: row.id,
    serial_no: row.serial_no,
    title: row.title,
    description: row.description,
    author_name: row.author_name,
    author_avatar: row.author_avatar,
    image_url: row.image_url,
    backdrop,
    model_id: row.model_id,
    device_model: row.device_model || "Unknown Device",
    resolution: row.resolution,
    elapsed_ms: row.elapsed_ms,
    cutout_params: cutoutParams,
    tags,
    likes_count: row.likes_count,
    bookmarks_count: row.bookmarks_count,
    comments_count: row.comments_count,
    liked: likedSet.has(row.id),
    bookmarked: bookmarkedSet.has(row.id),
    created_at: row.created_at,
  };
}

app.get("/health", (c) => c.json({ ok: true, service: "cutout-gallery" }));

app.get("/cards", async (c) => {
  const clientId = parseClientId(c.req.header("X-Client-Id"));
  const q = (c.req.query("q") || "").trim().toLowerCase();
  const tag = (c.req.query("tag") || "").trim();
  const model = (c.req.query("model") || "").trim();
  const sort = c.req.query("sort") === "popular" ? "likes_count DESC, created_at DESC" : "created_at DESC";
  const onlyBookmarked = c.req.query("bookmarked") === "1";

  const [{ results: rows }, { results: likes }, { results: marks }] = await Promise.all([
    c.env.DB.prepare(`SELECT * FROM cards ORDER BY ${sort} LIMIT 80`).all<CardRow>(),
    c.env.DB.prepare("SELECT card_id FROM card_likes WHERE client_id = ?")
      .bind(clientId)
      .all<{ card_id: string }>(),
    c.env.DB.prepare("SELECT card_id FROM card_bookmarks WHERE client_id = ?")
      .bind(clientId)
      .all<{ card_id: string }>(),
  ]);

  const likedSet = new Set((likes || []).map((r) => r.card_id));
  const markSet = new Set((marks || []).map((r) => r.card_id));

  let items = (rows || []).map((r) => rowToCard(r, likedSet, markSet));
  if (onlyBookmarked) items = items.filter((i) => i.bookmarked);
  if (model) items = items.filter((i) => i.model_id === model);
  if (tag) items = items.filter((i) => i.tags.includes(tag));
  if (q) {
    items = items.filter(
      (i) =>
        i.title.toLowerCase().includes(q) ||
        i.author_name.toLowerCase().includes(q) ||
        i.description.toLowerCase().includes(q) ||
        i.tags.some((t) => t.toLowerCase().includes(q)),
    );
  }
  return c.json({ ok: true, items });
});

app.post("/cards", async (c) => {
  const body = await c.req.json().catch(() => null);
  const parsed = CreateCardReqSchema.safeParse(body);
  if (!parsed.success) {
    return c.json(
      { ok: false, message: parsed.error.issues[0]?.message || "参数校验失败" },
      422,
    );
  }
  const input = parsed.data;
  const decoded = decodeDataUrl(input.image_base64);
  if (!decoded || decoded.bytes.byteLength > 8 * 1024 * 1024) {
    return c.json({ ok: false, message: "仅支持 ≤8MB 的 PNG/WebP/JPEG 图片" }, 400);
  }

  const id = crypto.randomUUID().replace(/-/g, "").slice(0, 12);
  const serialNo = `LYC-${String(Math.floor(1000 + Math.random() * 9000))}`;
  const ext = decoded.mime.split("/")[1] || "png";
  const key = `cards/${id}.${ext}`;
  await c.env.MEDIA.put(key, decoded.bytes, {
    httpMetadata: { contentType: decoded.mime },
  });

  const now = Date.now();
  const imageUrl = `/api/media/${key}`;
  await c.env.DB.prepare(
    `INSERT INTO cards
      (id, serial_no, title, description, author_name, author_avatar, image_url, backdrop, model_id, device_model, resolution, elapsed_ms, cutout_params_json, tags_json, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  )
    .bind(
      id,
      serialNo,
      input.title,
      input.description,
      input.author_name,
      input.author_avatar,
      imageUrl,
      input.backdrop,
      input.model_id,
      input.device_model,
      input.resolution,
      input.elapsed_ms,
      JSON.stringify(input.cutout_params),
      JSON.stringify(input.tags),
      now,
    )
    .run();

  const item: CardItem = {
    id,
    serial_no: serialNo,
    title: input.title,
    description: input.description,
    author_name: input.author_name,
    author_avatar: input.author_avatar,
    image_url: imageUrl,
    backdrop: input.backdrop,
    model_id: input.model_id,
    device_model: input.device_model,
    resolution: input.resolution,
    elapsed_ms: input.elapsed_ms,
    cutout_params: input.cutout_params,
    tags: input.tags,
    likes_count: 0,
    bookmarks_count: 0,
    comments_count: 0,
    liked: false,
    bookmarked: false,
    created_at: now,
  };
  return c.json({ ok: true, item }, 201);
});

app.get("/media/*", async (c) => {
  const key = c.req.path.replace(/^\/api\/media\//, "");
  if (!key || key.includes("..")) return c.text("invalid key", 400);
  const obj = await c.env.MEDIA.get(key);
  if (!obj) return c.text("not found", 404);
  const headers = new Headers();
  obj.writeHttpMetadata(headers);
  headers.set("Cache-Control", "public, max-age=31536000, immutable");
  return new Response(obj.body, { headers });
});

app.post("/cards/:id/like", async (c) => {
  const id = c.req.param("id");
  const clientId = parseClientId(c.req.header("X-Client-Id"));
  const exists = await c.env.DB.prepare(
    "SELECT 1 FROM card_likes WHERE card_id = ? AND client_id = ?",
  )
    .bind(id, clientId)
    .first();

  if (exists) {
    await c.env.DB.batch([
      c.env.DB.prepare("DELETE FROM card_likes WHERE card_id = ? AND client_id = ?").bind(
        id,
        clientId,
      ),
      c.env.DB.prepare(
        "UPDATE cards SET likes_count = MAX(0, likes_count - 1) WHERE id = ?",
      ).bind(id),
    ]);
  } else {
    await c.env.DB.batch([
      c.env.DB.prepare(
        "INSERT OR IGNORE INTO card_likes (card_id, client_id, created_at) VALUES (?, ?, ?)",
      ).bind(id, clientId, Date.now()),
      c.env.DB.prepare("UPDATE cards SET likes_count = likes_count + 1 WHERE id = ?").bind(id),
    ]);
  }
  const row = await c.env.DB.prepare("SELECT likes_count FROM cards WHERE id = ?")
    .bind(id)
    .first<{ likes_count: number }>();
  return c.json({ ok: true, liked: !exists, likes_count: row?.likes_count ?? 0 });
});

app.post("/cards/:id/bookmark", async (c) => {
  const id = c.req.param("id");
  const clientId = parseClientId(c.req.header("X-Client-Id"));
  const exists = await c.env.DB.prepare(
    "SELECT 1 FROM card_bookmarks WHERE card_id = ? AND client_id = ?",
  )
    .bind(id, clientId)
    .first();

  if (exists) {
    await c.env.DB.batch([
      c.env.DB.prepare("DELETE FROM card_bookmarks WHERE card_id = ? AND client_id = ?").bind(
        id,
        clientId,
      ),
      c.env.DB.prepare(
        "UPDATE cards SET bookmarks_count = MAX(0, bookmarks_count - 1) WHERE id = ?",
      ).bind(id),
    ]);
  } else {
    await c.env.DB.batch([
      c.env.DB.prepare(
        "INSERT OR IGNORE INTO card_bookmarks (card_id, client_id, created_at) VALUES (?, ?, ?)",
      ).bind(id, clientId, Date.now()),
      c.env.DB.prepare(
        "UPDATE cards SET bookmarks_count = bookmarks_count + 1 WHERE id = ?",
      ).bind(id),
    ]);
  }
  const row = await c.env.DB.prepare("SELECT bookmarks_count FROM cards WHERE id = ?")
    .bind(id)
    .first<{ bookmarks_count: number }>();
  return c.json({
    ok: true,
    bookmarked: !exists,
    bookmarks_count: row?.bookmarks_count ?? 0,
  });
});

app.get("/cards/:id/comments", async (c) => {
  const id = c.req.param("id");
  const { results } = await c.env.DB.prepare(
    "SELECT * FROM card_comments WHERE card_id = ? ORDER BY created_at DESC LIMIT 60",
  )
    .bind(id)
    .all<CommentItem>();
  return c.json({ ok: true, items: results || [] });
});

app.post("/cards/:id/comments", async (c) => {
  const id = c.req.param("id");
  const body = await c.req.json().catch(() => null);
  const parsed = CreateCommentReqSchema.safeParse(body);
  if (!parsed.success) {
    return c.json(
      { ok: false, message: parsed.error.issues[0]?.message || "评论校验失败" },
      422,
    );
  }
  const cid = crypto.randomUUID().replace(/-/g, "").slice(0, 12);
  const now = Date.now();
  await c.env.DB.batch([
    c.env.DB.prepare(
      "INSERT INTO card_comments (id, card_id, author_name, content, created_at) VALUES (?, ?, ?, ?, ?)",
    ).bind(cid, id, parsed.data.author_name, parsed.data.content, now),
    c.env.DB.prepare("UPDATE cards SET comments_count = comments_count + 1 WHERE id = ?").bind(
      id,
    ),
  ]);
  const item: CommentItem = {
    id: cid,
    card_id: id,
    author_name: parsed.data.author_name,
    content: parsed.data.content,
    created_at: now,
  };
  return c.json({ ok: true, item }, 201);
});

export const onRequest = handle(app);

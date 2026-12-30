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
import { createMojiAuthRoutes, getMojiUser, type MojiAuthBindings } from "./_lib/moji-auth";
import { memoDelete, memoOnce } from "./_lib/memo";
import { purgeEdgeCache, withEdgeCache } from "./_lib/edge";
import { buildOpenApiSpec } from "./_lib/openapi";
import { buildOpenUiSnapshot } from "./_lib/openui";

interface Env extends MojiAuthBindings {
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

const R2_STATE_KEY = "db/state.json";

interface R2State {
  cards: CardItem[];
  likes: Record<string, string[]>;
  bookmarks: Record<string, string[]>;
  comments: Record<string, CommentItem[]>;
}

async function loadR2State(bucket: R2Bucket): Promise<R2State> {
  return memoOnce("r2:state", 60, async () => {
    const obj = await bucket.get(R2_STATE_KEY);
    if (!obj) {
      return { cards: [], likes: {}, bookmarks: {}, comments: {} };
    }
    try {
      const data = (await obj.json()) as Partial<R2State>;
      return {
        cards: Array.isArray(data.cards) ? data.cards : [],
        likes: data.likes && typeof data.likes === "object" ? data.likes : {},
        bookmarks: data.bookmarks && typeof data.bookmarks === "object" ? data.bookmarks : {},
        comments: data.comments && typeof data.comments === "object" ? data.comments : {},
      };
    } catch {
      return { cards: [], likes: {}, bookmarks: {}, comments: {} };
    }
  });
}

async function saveR2State(bucket: R2Bucket, state: R2State): Promise<void> {
  await bucket.put(R2_STATE_KEY, JSON.stringify(state), {
    httpMetadata: { contentType: "application/json" },
  });
  memoDelete("r2:state");
  await Promise.all([
    purgeEdgeCache("/api/cards"),
    purgeEdgeCache("/api/cards?sort=latest"),
    purgeEdgeCache("/api/cards?sort=popular"),
  ]);
}

function filterCards(
  items: CardItem[],
  opts: { q: string; tag: string; model: string; onlyBookmarked: boolean; popular: boolean },
): CardItem[] {
  let out = items.slice();
  if (opts.onlyBookmarked) out = out.filter((i) => i.bookmarked);
  if (opts.model) out = out.filter((i) => i.model_id === opts.model);
  if (opts.tag) out = out.filter((i) => i.tags.includes(opts.tag));
  if (opts.q) {
    out = out.filter(
      (i) =>
        i.title.toLowerCase().includes(opts.q) ||
        i.author_name.toLowerCase().includes(opts.q) ||
        i.description.toLowerCase().includes(opts.q) ||
        i.device_model.toLowerCase().includes(opts.q) ||
        i.tags.some((t) => t.toLowerCase().includes(opts.q)),
    );
  }
  out.sort((a, b) =>
    opts.popular ? b.likes_count - a.likes_count || b.created_at - a.created_at : b.created_at - a.created_at,
  );
  return out.slice(0, 80);
}

app.get("/health", (c) =>
  c.json({
    ok: true,
    service: "cutout-gallery",
    openapi: "/openapi.json",
    docs: "/docs",
    openui: "/api/openui",
    ui_kit: "@lyco-team/lilyco-ui",
  }),
);

app.get("/openapi.json", (c) => {
  const origin = new URL(c.req.url).origin;
  c.header("Cache-Control", "public, max-age=300");
  return c.json(buildOpenApiSpec(origin));
});

app.get("/openui", async (c) => {
  const origin = new URL(c.req.url).origin;
  const popular = c.req.query("sort") === "popular";
  const limitRaw = Number(c.req.query("limit") || "6");
  const limit = Number.isFinite(limitRaw) ? Math.min(24, Math.max(1, Math.floor(limitRaw))) : 6;
  const st = await loadR2State(c.env.MEDIA);
  const items = filterCards(
    st.cards.map((card) => ({ ...card, liked: false, bookmarked: false })),
    { q: "", tag: "", model: "", onlyBookmarked: false, popular },
  ).slice(0, limit);
  c.header("Cache-Control", "public, max-age=30, stale-while-revalidate=120");
  return c.json(buildOpenUiSnapshot(items, origin));
});

app.route("/auth", createMojiAuthRoutes());

async function ensureMembershipTables(db: D1Database) {
  await db.batch([
    db.prepare(
      `CREATE TABLE IF NOT EXISTS cutout_memberships (
        user_id TEXT PRIMARY KEY,
        tier TEXT NOT NULL DEFAULT 'pro',
        expires_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL
      )`,
    ),
    db.prepare(
      `CREATE TABLE IF NOT EXISTS cutout_receipt_claims (
        order_id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        sku TEXT NOT NULL,
        claimed_at INTEGER NOT NULL
      )`,
    ),
  ]);
}

app.get("/membership", async (c) => {
  const user = await getMojiUser(c.env, c.req.header("Cookie"));
  if (!user) {
    return c.json({
      ok: true,
      active: false,
      tier: "free",
      expires_at: 0,
      upgrade_url: "https://lilyco42.top/#/memberships?sku=cutout_pro",
    });
  }
  await ensureMembershipTables(c.env.DB);
  const row = await c.env.DB.prepare(
    "SELECT tier, expires_at FROM cutout_memberships WHERE user_id = ?",
  )
    .bind(user.id)
    .first<{ tier: string; expires_at: number }>();
  const nowSec = Math.floor(Date.now() / 1000);
  const active = Boolean(row && Number(row.expires_at) > nowSec);
  return c.json({
    ok: true,
    active,
    tier: active ? row!.tier : "free",
    expires_at: active ? Number(row!.expires_at) : 0,
    upgrade_url: "https://lilyco42.top/#/memberships?sku=cutout_pro",
  });
});

app.post("/membership/claim", async (c) => {
  const user = await getMojiUser(c.env, c.req.header("Cookie"));
  if (!user) return c.json({ ok: false, message: "请先登录账号后再激活 Pro 会员" }, 401);
  const body = (await c.req.json().catch(() => null)) as { receipt?: string } | null;
  const receipt = String(body?.receipt ?? "").trim();
  if (!receipt) return c.json({ ok: false, message: "缺少核销凭证" }, 400);

  const verifyRes = await fetch("https://lilyco42.top/api/v1/ecosystem/receipt/verify", {
    method: "POST",
    headers: { "Content-Type": "application/json", "User-Agent": "cutout-gallery/1.0" },
    body: JSON.stringify({ receipt, product: "cutout" }),
    signal: AbortSignal.timeout(10000),
  });
  const verified = (await verifyRes.json().catch(() => null)) as {
    ok?: boolean;
    message?: string;
    data?: { order_id: string; sku: string; tier: string; duration_days: number };
  } | null;
  if (!verifyRes.ok || !verified?.ok || !verified.data) {
    return c.json(
      { ok: false, message: verified?.message || "核销凭证验证失败" },
      verifyRes.status === 410 ? 410 : 400,
    );
  }

  await ensureMembershipTables(c.env.DB);
  const { order_id: orderId, sku, tier, duration_days: days } = verified.data;
  const nowSec = Math.floor(Date.now() / 1000);
  const existingClaim = await c.env.DB.prepare(
    "SELECT user_id FROM cutout_receipt_claims WHERE order_id = ?",
  )
    .bind(orderId)
    .first<{ user_id: string }>();
  if (existingClaim) {
    if (existingClaim.user_id !== user.id) {
      return c.json({ ok: false, message: "该核销凭证已被其他账号使用" }, 409);
    }
    const cur = await c.env.DB.prepare(
      "SELECT tier, expires_at FROM cutout_memberships WHERE user_id = ?",
    )
      .bind(user.id)
      .first<{ tier: string; expires_at: number }>();
    return c.json({
      ok: true,
      already_claimed: true,
      active: Boolean(cur && Number(cur.expires_at) > nowSec),
      tier: cur?.tier || tier,
      expires_at: Number(cur?.expires_at || 0),
    });
  }

  const currentMem = await c.env.DB.prepare(
    "SELECT expires_at FROM cutout_memberships WHERE user_id = ?",
  )
    .bind(user.id)
    .first<{ expires_at: number }>();
  const baseTime = Math.max(nowSec, Number(currentMem?.expires_at ?? 0));
  const nextExpire = baseTime + Math.max(1, Number(days || 30)) * 86400;

  await c.env.DB.batch([
    c.env.DB.prepare(
      "INSERT INTO cutout_receipt_claims (order_id, user_id, sku, claimed_at) VALUES (?, ?, ?, ?)",
    ).bind(orderId, user.id, sku, nowSec),
    c.env.DB.prepare(
      `INSERT INTO cutout_memberships (user_id, tier, expires_at, updated_at)
       VALUES (?, ?, ?, ?)
       ON CONFLICT(user_id) DO UPDATE SET tier = excluded.tier, expires_at = excluded.expires_at, updated_at = excluded.updated_at`,
    ).bind(user.id, tier || "pro", nextExpire, nowSec),
  ]);

  return c.json({
    ok: true,
    active: true,
    tier: tier || "pro",
    expires_at: nextExpire,
  });
});

app.get("/cards", async (c) => {
  const q = (c.req.query("q") || "").trim().toLowerCase();
  const tag = (c.req.query("tag") || "").trim();
  const model = (c.req.query("model") || "").trim();
  const popular = c.req.query("sort") === "popular";
  const onlyBookmarked = c.req.query("bookmarked") === "1";
  const hasCookie = Boolean(c.req.header("Cookie")?.includes("session="));

  const defer = (p: Promise<void>) => {
    try {
      c.executionCtx.waitUntil(p);
    } catch {
      // local dev without executionCtx
    }
  };

  // Public guest feed: L2 Cloudflare Edge Cache (30s fresh + 300s SWR) -> L1 single-flight memo -> R2
  if (!hasCookie && !onlyBookmarked && !q && !tag && !model) {
    const u = new URL(c.req.url);
    const cachePath = `${u.pathname}${u.search}`;
    return withEdgeCache(
      cachePath,
      { seconds: 30, staleSeconds: 300 },
      async () => {
        const st = await loadR2State(c.env.MEDIA);
        const hydrated = st.cards.map((card) => ({
          ...card,
          liked: false,
          bookmarked: false,
        }));
        return c.json({
          ok: true,
          items: filterCards(hydrated, { q, tag, model, onlyBookmarked, popular }),
          storage: "r2",
        });
      },
      defer,
    );
  }

  const user = hasCookie ? await getMojiUser(c.env, c.req.header("Cookie")) : null;
  const userId = user?.id || "";
  const st = await loadR2State(c.env.MEDIA);
  const hydrated = st.cards.map((card) => ({
    ...card,
    liked: userId ? (st.likes[card.id] || []).includes(userId) : false,
    bookmarked: userId ? (st.bookmarks[card.id] || []).includes(userId) : false,
  }));
  return c.json({
    ok: true,
    items: filterCards(hydrated, { q, tag, model, onlyBookmarked, popular }),
    storage: "r2",
  });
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

  try {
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
  } catch {
    const st = await loadR2State(c.env.MEDIA);
    st.cards.unshift(item);
    await saveR2State(c.env.MEDIA, st);
  }
  return c.json({ ok: true, item }, 201);
});

app.get("/media/*", async (c) => {
  const key = c.req.path.replace(/^\/api\/media\//, "");
  if (!key || key.includes("..")) return c.text("invalid key", 400);
  const defer = (p: Promise<void>) => {
    try {
      c.executionCtx.waitUntil(p);
    } catch {
      // local dev
    }
  };
  return withEdgeCache(
    c.req.path,
    { seconds: 31536000, immutable: true },
    async () => {
      const obj = await c.env.MEDIA.get(key);
      if (!obj) return c.text("not found", 404);
      const headers = new Headers();
      obj.writeHttpMetadata(headers);
      headers.set("Cache-Control", "public, max-age=31536000, immutable");
      return new Response(obj.body, { headers });
    },
    defer,
  );
});

app.post("/cards/:id/like", async (c) => {
  const id = c.req.param("id");
  const user = await getMojiUser(c.env, c.req.header("Cookie"));
  if (!user) return c.json({ ok: false, message: "请先登录后再点赞" }, 401);
  const clientId = user.id;
  try {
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
  } catch {
    const st = await loadR2State(c.env.MEDIA);
    const list = st.likes[id] || [];
    const has = list.includes(clientId);
    st.likes[id] = has ? list.filter((x) => x !== clientId) : [...list, clientId];
    const card = st.cards.find((x) => x.id === id);
    if (card) card.likes_count = st.likes[id].length;
    await saveR2State(c.env.MEDIA, st);
    return c.json({ ok: true, liked: !has, likes_count: st.likes[id].length });
  }
});

app.post("/cards/:id/bookmark", async (c) => {
  const id = c.req.param("id");
  const user = await getMojiUser(c.env, c.req.header("Cookie"));
  if (!user) return c.json({ ok: false, message: "请先登录后再收藏" }, 401);
  const clientId = user.id;
  try {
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
  } catch {
    const st = await loadR2State(c.env.MEDIA);
    const list = st.bookmarks[id] || [];
    const has = list.includes(clientId);
    st.bookmarks[id] = has ? list.filter((x) => x !== clientId) : [...list, clientId];
    const card = st.cards.find((x) => x.id === id);
    if (card) card.bookmarks_count = st.bookmarks[id].length;
    await saveR2State(c.env.MEDIA, st);
    return c.json({ ok: true, bookmarked: !has, bookmarks_count: st.bookmarks[id].length });
  }
});

app.get("/cards/:id/comments", async (c) => {
  const id = c.req.param("id");
  try {
    const { results } = await c.env.DB.prepare(
      "SELECT * FROM card_comments WHERE card_id = ? ORDER BY created_at DESC LIMIT 60",
    )
      .bind(id)
      .all<CommentItem>();
    return c.json({ ok: true, items: results || [] });
  } catch {
    const st = await loadR2State(c.env.MEDIA);
    return c.json({ ok: true, items: st.comments[id] || [] });
  }
});

app.post("/cards/:id/comments", async (c) => {
  const id = c.req.param("id");
  const user = await getMojiUser(c.env, c.req.header("Cookie"));
  if (!user) return c.json({ ok: false, message: "请先登录后再评论" }, 401);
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
  const item: CommentItem = {
    id: cid,
    card_id: id,
    author_name: user.username,
    content: parsed.data.content,
    created_at: now,
  };
  try {
    await c.env.DB.batch([
      c.env.DB.prepare(
        "INSERT INTO card_comments (id, card_id, author_name, content, created_at) VALUES (?, ?, ?, ?, ?)",
      ).bind(cid, id, user.username, parsed.data.content, now),
      c.env.DB.prepare("UPDATE cards SET comments_count = comments_count + 1 WHERE id = ?").bind(
        id,
      ),
    ]);
  } catch {
    const st = await loadR2State(c.env.MEDIA);
    st.comments[id] = [item, ...(st.comments[id] || [])];
    const card = st.cards.find((x) => x.id === id);
    if (card) card.comments_count = st.comments[id].length;
    await saveR2State(c.env.MEDIA, st);
  }
  return c.json({ ok: true, item }, 201);
});

export const onRequest = handle(app);

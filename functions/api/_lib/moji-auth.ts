import { acceptLilycoLogin, beginLilycoLogin, lilycoAccountEnabled, pendingHeader, type LilycoAccountBindings } from "./lilyco-account";
import { Hono, type Context } from "hono";
import postgres from "postgres";
import { memoDelete, memoOnce } from "./memo";

export interface MojiAuthBindings extends LilycoAccountBindings {
  MOJI_SOCIAL_HYPERDRIVE?: Hyperdrive;
}

export interface PublicUser {
  id: string;
  username: string;
}

interface UserRow extends PublicUser {
  password_hash: string;
  salt: string;
}

const SSO_COOKIE = "lilyco_session";
const SITE_COOKIE = "__Host-cutout_session";
const LEGACY_COOKIE = "__Host-moji_session";
const SESSION_AGE = 7 * 24 * 60 * 60;
const HASH_ITERATIONS = 100_000;
const encoder = new TextEncoder();

function nowSec(): number {
  return Math.floor(Date.now() / 1000);
}

function toHex(data: ArrayBuffer | Uint8Array): string {
  const bytes = data instanceof Uint8Array ? data : new Uint8Array(data);
  return Array.from(bytes, (n) => n.toString(16).padStart(2, "0")).join("");
}

function fromHex(value: string): Uint8Array<ArrayBuffer> {
  const data = new Uint8Array(new ArrayBuffer(value.length / 2));
  for (let i = 0; i < data.length; i++) {
    data[i] = parseInt(value.slice(i * 2, i * 2 + 2), 16);
  }
  return data;
}

async function sha256(text: string): Promise<string> {
  return toHex(await crypto.subtle.digest("SHA-256", encoder.encode(text)));
}

async function passwordHash(password: string, salt: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(password),
    "PBKDF2",
    false,
    ["deriveBits"],
  );
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", hash: "SHA-256", salt: fromHex(salt), iterations: HASH_ITERATIONS },
    key,
    256,
  );
  return toHex(bits);
}

function equalDigest(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

function siteSessionToken(header: string | undefined) {
  const cookie = (header ?? "").split(";").map(value => value.trim()).find(value => value.startsWith(SITE_COOKIE + "="));
  const token = cookie?.slice(SITE_COOKIE.length + 1);
  return token && /^[a-f0-9]{64}$/.test(token) ? token : null;
}

function siteCookie(token: string, maxAge: number) {
  return `${SITE_COOKIE}=${token}; Path=/; Max-Age=${maxAge}; HttpOnly; Secure; SameSite=Lax`;
}

function extractSessionToken(cookieHeader: string | undefined): string | null {
  const current = siteSessionToken(cookieHeader);
  if (current) return current;
  const raw = cookieHeader ?? "";
  let legacy: string | null = null;
  for (const field of raw.split(";")) {
    const pair = field.trim();
    if (pair.startsWith(`${SSO_COOKIE}=`)) {
      const token = pair.slice(SSO_COOKIE.length + 1);
      if (/^[a-f0-9]{64}$/.test(token)) return token;
    } else if (pair.startsWith(`${LEGACY_COOKIE}=`)) {
      const token = pair.slice(LEGACY_COOKIE.length + 1);
      if (/^[a-f0-9]{64}$/.test(token)) legacy = token;
    }
  }
  return legacy;
}

function buildCookie(reqUrl: string, token: string, maxAge: number): string {
  let host = "";
  try {
    host = new URL(reqUrl).hostname.toLowerCase();
  } catch {
    host = "";
  }
  const domainPart =
    host === "lilyco42.top" || host.endsWith(".lilyco42.top")
      ? "; Domain=.lilyco42.top"
      : "";
  return `${SSO_COOKIE}=${token}${domainPart}; Path=/; Max-Age=${maxAge}; HttpOnly; Secure; SameSite=Lax`;
}

function openSql(hd: Hyperdrive) {
  return postgres(hd.connectionString, {
    max: 1,
    prepare: false,
    connect_timeout: 5,
    ssl: "disable",
    onnotice: () => {},
  });
}

async function withSql<T>(
  hd: Hyperdrive | undefined,
  fn: (sql: ReturnType<typeof postgres>) => Promise<T>,
): Promise<T | null> {
  if (!hd) return null;
  const sql = openSql(hd);
  try {
    return await fn(sql);
  } finally {
    await sql.end({ timeout: 1 }).catch(() => {});
  }
}

export async function getMojiUser(
  env: MojiAuthBindings,
  cookieHeader: string | undefined,
): Promise<PublicUser | null> {
  const token = extractSessionToken(cookieHeader);
  if (!token || !env.MOJI_SOCIAL_HYPERDRIVE) return null;
  const now = nowSec();
  const tokenHash = await sha256(token);
  try {
    return await memoOnce(`sess:${tokenHash}`, 60, async () => {
      return await withSql(env.MOJI_SOCIAL_HYPERDRIVE, async (sql) => {
        const rows = await sql<PublicUser[]>`
          SELECT u.id, u.username
          FROM moji_social.social_sessions s
          JOIN moji_social.social_users u ON u.id = s.user_id
          WHERE s.token_hash = ${tokenHash}
            AND s.expires_at > ${now}
            AND NOT EXISTS (
              SELECT 1 FROM moji_social.moji_social_user_bans b
              WHERE b.user_id = u.id
                AND (b.expires_at IS NULL OR b.expires_at > ${now})
            )
          LIMIT 1
        `;
        return rows[0] ?? null;
      });
    });
  } catch {
    return null;
  }
}

function parseCreds(raw: unknown, registering: boolean): { username: string; password: string } {
  if (
    !raw ||
    typeof raw !== "object" ||
    !("username" in raw) ||
    !("password" in raw) ||
    typeof raw.username !== "string" ||
    typeof raw.password !== "string"
  ) {
    throw new Error("请输入用户名和密码");
  }
  const username = raw.username.trim().normalize("NFKC").toLowerCase().normalize("NFKC");
  if (!/^[\p{L}\p{N}_]{3,24}$/u.test(username)) {
    throw new Error("用户名须为 3–24 个字母、数字或下划线");
  }
  const password = raw.password;
  if (
    !password.length ||
    encoder.encode(password).length > 128 ||
    (registering && Array.from(password).length < 12)
  ) {
    throw new Error("密码须至少 12 个字符（与 Moji 统一账号规则一致）");
  }
  return { username, password };
}

async function issueSession(
  c: Context<{ Bindings: MojiAuthBindings }>,
  sql: ReturnType<typeof postgres>,
  user: PublicUser,
  siteOnly = false,
) {
  const token = toHex(crypto.getRandomValues(new Uint8Array(32)));
  const tokenHash = await sha256(token);
  const oldToken = extractSessionToken(c.req.header("Cookie"));
  const now = nowSec();
  const expires = now + SESSION_AGE;

  const inserted = await sql<{ user_id: string }[]>`
    INSERT INTO moji_social.social_sessions(token_hash, user_id, expires_at)
    SELECT ${tokenHash}, ${user.id}, ${expires}
    WHERE NOT EXISTS (
      SELECT 1 FROM moji_social.moji_social_user_bans
      WHERE user_id = ${user.id} AND (expires_at IS NULL OR expires_at > ${now})
    )
    RETURNING user_id
  `;
  if (!inserted.length) {
    return c.json({ ok: false, error: "此账号已被封禁" }, 403);
  }
  if (oldToken) {
    const oldHash = await sha256(oldToken);
    await sql`DELETE FROM moji_social.social_sessions WHERE token_hash = ${oldHash}`.catch(
      () => {},
    );
  }
  c.header("Set-Cookie", siteOnly ? siteCookie(token, SESSION_AGE) : buildCookie(c.req.url, token, SESSION_AGE));
  if (!siteOnly) c.header("Set-Cookie", siteCookie("", 0), { append: true });
  return c.json({ ok: true, user });
}

async function resolveLilycoIdentity(
  sql: ReturnType<typeof postgres>, subject: string, current: PublicUser | null,
) {
  return sql.begin(async tx => {
    const find = async () => (await tx<PublicUser[]>`
      SELECT u.id,u.username FROM moji_social.moji_social_lilyco_accounts l
      JOIN moji_social.social_users u ON u.id=l.user_id WHERE l.subject=${subject}
    `)[0];
    const linked = await find();
    if (linked) return !current || current.id === linked.id ? linked : null;
    const id = current?.id ?? "lilyco:" + subject;
    if (!current) {
      const username = "lyco_" + subject.replace(/-/g, "").slice(0, 19);
      const unavailable = toHex(crypto.getRandomValues(new Uint8Array(32)));
      await tx`INSERT INTO moji_social.social_users(id,username,password_hash,salt,created_at)
        VALUES (${id},${username},${unavailable},${unavailable.slice(0, 32)},${nowSec()})
        ON CONFLICT(id) DO NOTHING`;
    }
    await tx`INSERT INTO moji_social.moji_social_lilyco_accounts(subject,user_id)
      VALUES (${subject},${id}) ON CONFLICT DO NOTHING`;
    const identity = await find();
    return identity?.id === id ? identity : null;
  });
}

export function createMojiAuthRoutes() {
  const auth = new Hono<{ Bindings: MojiAuthBindings }>();

  auth.use("*", async (c, next) => {
    c.header("Cache-Control", "private, no-store");
    await next();
  });

  auth.get("/session", async (c) => {
    if (!c.env.MOJI_SOCIAL_HYPERDRIVE) {
      return c.json({ ok: true, user: null, unified: false });
    }
    const user = await getMojiUser(c.env, c.req.header("Cookie"));
    const lilyco = lilycoAccountEnabled(c.env);
    return c.json({ ok: true, user, unified: true, lilyco, linkedSession: Boolean(user && siteSessionToken(c.req.header("Cookie"))) });
  });

  auth.get("/lilyco/start", async c => {
    if (!lilycoAccountEnabled(c.env) || !c.env.MOJI_SOCIAL_HYPERDRIVE) return c.notFound();
    c.header("Referrer-Policy", "no-referrer");
    const current = await getMojiUser(c.env, c.req.header("Cookie"));
    const start = await beginLilycoLogin(current);
    c.header("Set-Cookie", start.cookie);
    return c.redirect(start.redirect, 303);
  });

  auth.get("/lilyco/callback", async c => {
    if (!lilycoAccountEnabled(c.env) || !c.env.MOJI_SOCIAL_HYPERDRIVE) return c.notFound();
    c.header("Referrer-Policy", "no-referrer");
    const current = await getMojiUser(c.env, c.req.header("Cookie"));
    const subject = await acceptLilycoLogin(c.req.url, c.req.header("Cookie"), current).catch(() => null);
    let session: Response | null = null;
    if (subject) {
      session = await withSql(c.env.MOJI_SOCIAL_HYPERDRIVE, async sql => {
        const identity = await resolveLilycoIdentity(sql, subject, current);
        return identity ? issueSession(c, sql, identity, true) : null;
      }).catch(() => null);
    }
    if (!session?.ok) {
      c.header("Set-Cookie", pendingHeader("", 0));
      return c.redirect("/?account_error=lilyco", 303);
    }
    const headers = new Headers(session.headers);
    headers.append("Set-Cookie", pendingHeader("", 0));
    headers.set("Location", "/");
    headers.delete("Content-Type");
    return new Response(null, {status: 303, headers});
  });

  auth.post("/login", async (c) => {
    if (!c.env.MOJI_SOCIAL_HYPERDRIVE) {
      return c.json({ ok: false, error: "Moji 统一账号数据库未绑定" }, 503);
    }
    const body = await c.req.json().catch(() => null);
    let creds: { username: string; password: string };
    try {
      creds = parseCreds(body, false);
    } catch (e) {
      return c.json({ ok: false, error: (e as Error).message }, 400);
    }

    try {
      return (
        (await withSql(c.env.MOJI_SOCIAL_HYPERDRIVE, async (sql) => {
          const rows = await sql<UserRow[]>`
            SELECT id, username, password_hash, salt
            FROM moji_social.social_users
            WHERE username = ${creds.username}
            LIMIT 1
          `;
          const user = rows[0];
          const computed = await passwordHash(creds.password, user?.salt ?? "0".repeat(32));
          if (!user || !equalDigest(computed, user.password_hash)) {
            return c.json({ ok: false, error: "用户名或密码不正确" }, 401);
          }
          return issueSession(c, sql, { id: user.id, username: user.username });
        })) ?? c.json({ ok: false, error: "账号服务暂不可用" }, 503)
      );
    } catch {
      return c.json({ ok: false, error: "登录失败，请稍后重试" }, 503);
    }
  });

  auth.post("/register", async (c) => {
    if (!c.env.MOJI_SOCIAL_HYPERDRIVE) {
      return c.json({ ok: false, error: "Moji 统一账号数据库未绑定" }, 503);
    }
    const body = await c.req.json().catch(() => null);
    let creds: { username: string; password: string };
    try {
      creds = parseCreds(body, true);
    } catch (e) {
      return c.json({ ok: false, error: (e as Error).message }, 400);
    }

    try {
      return (
        (await withSql(c.env.MOJI_SOCIAL_HYPERDRIVE, async (sql) => {
          const id = crypto.randomUUID();
          const salt = toHex(crypto.getRandomValues(new Uint8Array(16)));
          const hash = await passwordHash(creds.password, salt);
          const inserted = await sql<{ id: string }[]>`
            INSERT INTO moji_social.social_users(id, username, password_hash, salt, created_at)
            VALUES (${id}, ${creds.username}, ${hash}, ${salt}, ${nowSec()})
            ON CONFLICT (username) DO NOTHING
            RETURNING id
          `;
          if (!inserted.length) {
            return c.json({ ok: false, error: "用户名已被使用" }, 409);
          }
          return issueSession(c, sql, { id, username: creds.username });
        })) ?? c.json({ ok: false, error: "账号服务暂不可用" }, 503)
      );
    } catch {
      return c.json({ ok: false, error: "注册失败，请稍后重试" }, 503);
    }
  });

  auth.post("/logout", async (c) => {
    if (siteSessionToken(c.req.header("Cookie")) && c.req.header("Origin") !== "https://cutout.lilyco42.top") {
      return c.json({ok:false,error:"请从作品库退出登录"}, 403);
    }
    const token = extractSessionToken(c.req.header("Cookie"));
    if (token && c.env.MOJI_SOCIAL_HYPERDRIVE) {
      const tokenHash = await sha256(token);
      memoDelete(`sess:${tokenHash}`);
      await withSql(c.env.MOJI_SOCIAL_HYPERDRIVE, async (sql) => {
        await sql`DELETE FROM moji_social.social_sessions WHERE token_hash = ${tokenHash}`;
      }).catch(() => {});
    }
    c.header("Set-Cookie", buildCookie(c.req.url, "", 0));
    c.header("Set-Cookie", siteCookie("", 0), { append: true });
    return c.json({ ok: true });
  });

  return auth;
}

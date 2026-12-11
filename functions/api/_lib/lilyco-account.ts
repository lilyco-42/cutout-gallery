const issuer = "https://moji.lilyco42.top/api/lilyco";
const pendingCookie = "__Host-cutout_lilyco_pending";
const uuid = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/;
const opaque = /^[A-Za-z0-9_-]{43}$/;

export type LilycoAccountBindings = { LILYCO_ACCOUNT_ENABLED?: string; LILYCO_COMMUNITY_LINKS?: D1Database };
export type MojiAccount = { id: string; username: string };

function base64url(data: Uint8Array) {
  return btoa(String.fromCharCode(...data)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function random() {
  return base64url(crypto.getRandomValues(new Uint8Array(32)));
}

export function lilycoAccountEnabled(env: LilycoAccountBindings) {
  return env.LILYCO_ACCOUNT_ENABLED === "1" && !!env.LILYCO_COMMUNITY_LINKS;
}

export function pendingHeader(payload: string, maxAge: number) {
  return `${pendingCookie}=${payload}; Path=/; Max-Age=${maxAge}; Secure; HttpOnly; SameSite=Lax`;
}

export async function beginLilycoLogin(user: MojiAccount | null) {
  const state = random();
  const verifier = random();
  const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier));
  const query = new URLSearchParams({
    client_id: "cutout",
    state,
    code_challenge: base64url(new Uint8Array(hash)),
  });
  return {
    redirect: `${issuer}/authorize?${query}`,
    cookie: pendingHeader([state, verifier, user?.id ?? ""].join("."), 600),
  };
}

export async function acceptLilycoLogin(url: string, cookie: string | undefined, user: MojiAccount | null) {
  const query = new URL(url).searchParams;
  const code = query.get("code");
  const state = query.get("state");
  const matches = (cookie ?? "").split(";").map(value => value.trim())
    .filter(value => value.startsWith(pendingCookie + "="));
  if (matches.length !== 1 || !code || !opaque.test(code)) return null;
  const [expected, verifier, userId] = matches[0].slice(pendingCookie.length + 1).split(".");
  if (state !== expected || !opaque.test(expected) || !opaque.test(verifier) || userId !== (user?.id ?? "")) return null;
  const response = await fetch(issuer + "/token", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ client_id: "cutout", code, code_verifier: verifier }),
    redirect: "manual",
    signal: AbortSignal.timeout(5000),
  });
  if (response.status !== 200) return null;
  const result: unknown = await response.json().catch(() => null);
  if (!result || typeof result !== "object" || !("id" in result) || typeof result.id !== "string" || !uuid.test(result.id)) return null;
  return result.id;
}

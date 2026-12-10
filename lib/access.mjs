// Sign-in through Cloudflare Access (https://developers.cloudflare.com/cloudflare-one/identity/authorization-cookie/validating-json/).
// Access lets in only the people the owner invited and adds a signed token (JWT) to every request it passes on, in the
// Cf-Access-Jwt-Assertion header. The worker checks that token itself: signature by the team's current keys, issuer,
// audience (the application's AUD tag) and expiry. So a request that reached the worker some other way (the workers.dev
// address, a forged header) is refused, and nothing here trusts a header that a client could set by itself.
// The account is the token's `sub` (a stable Access user id), not the e-mail address, so no address is stored.

/** Thrown when the keys cannot be fetched: a temporary outage of sign-in, not a refused user. */
export class AccessUnavailable extends Error {}

const KEY_TTL = 60 * 60 * 1000;      // keys are re-read at least hourly (Access rotates them every few weeks)
const REFETCH_AFTER = 5 * 60 * 1000; // an unknown key id re-reads the keys, but at most once in five minutes
const SKEW = 60;                     // seconds of clock difference allowed for exp and nbf

/** @type {Map<string, {at: number, keys: Map<string, CryptoKey>}>} */
const keyCache = new Map();

/** @param {string} s */
function b64url(s) {
  const b = atob(s.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(s.length / 4) * 4, "="));
  return Uint8Array.from(b, c => c.charCodeAt(0));
}
/** @param {string} s @returns {unknown} */
const jsonPart = s => JSON.parse(new TextDecoder().decode(b64url(s)));

/** @param {string} issuer @param {number} now @param {typeof fetch} fetcher */
async function readKeys(issuer, now, fetcher) {
  let body;
  try {
    const res = await fetcher(issuer + "/cdn-cgi/access/certs", { headers: { Accept: "application/json" } });
    if (!res.ok) throw new Error("status " + res.status);
    body = /** @type {{keys?: unknown}} */ (await res.json());
  } catch { throw new AccessUnavailable("Access keys unavailable"); }
  /** @type {Map<string, CryptoKey>} */
  const keys = new Map();
  for (const jwk of Array.isArray(body?.keys) ? body.keys : []) {
    if (!jwk || jwk.kty !== "RSA" || typeof jwk.kid !== "string") continue;
    try {
      keys.set(jwk.kid, await crypto.subtle.importKey("jwk", { kty: "RSA", n: jwk.n, e: jwk.e },
        { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["verify"]));
    } catch { /* a key we cannot read is skipped; a token signed by it is refused */ }
  }
  const entry = { at: now, keys };
  keyCache.set(issuer, entry);
  return entry;
}

/** @param {string} issuer @param {string} kid @param {number} now @param {typeof fetch} fetcher */
async function keyFor(issuer, kid, now, fetcher) {
  let entry = keyCache.get(issuer);
  if (!entry || now - entry.at >= KEY_TTL) entry = await readKeys(issuer, now, fetcher);
  else if (!entry.keys.has(kid) && now - entry.at >= REFETCH_AFTER) entry = await readKeys(issuer, now, fetcher);
  return entry.keys.get(kid) ?? null;
}

/**
 * The account of a request signed in through Access, or null when the request carries no valid token.
 * Throws AccessUnavailable when the team's keys cannot be read.
 * @param {Request} request
 * @param {{team: string, aud: string}} config the Access team name (<team>.cloudflareaccess.com) and the AUD tag
 * @param {{fetch?: typeof fetch, now?: number}} [options]
 * @returns {Promise<string|null>}
 */
export const accessOwner = async (request, { team, aud }, { fetch: fetcher = fetch, now = Date.now() } = {}) => {
  const token = request.headers.get("Cf-Access-Jwt-Assertion");
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  /** @type {Record<string, unknown>} */
  let header, payload;
  try {
    header = /** @type {Record<string, unknown>} */ (jsonPart(parts[0]));
    payload = /** @type {Record<string, unknown>} */ (jsonPart(parts[1]));
  } catch { return null; }
  if (!header || !payload || typeof header !== "object" || typeof payload !== "object") return null;
  if (header.alg !== "RS256" || typeof header.kid !== "string") return null;
  const issuer = "https://" + team + ".cloudflareaccess.com";
  if (payload.iss !== issuer) return null;
  const audiences = Array.isArray(payload.aud) ? payload.aud : [payload.aud];
  if (!audiences.includes(aud)) return null;
  const seconds = now / 1000;
  if (typeof payload.exp !== "number" || payload.exp + SKEW <= seconds) return null;
  if (payload.nbf != null && (typeof payload.nbf !== "number" || payload.nbf - SKEW > seconds)) return null;
  if (typeof payload.sub !== "string" || !payload.sub) return null; // service tokens have no user and are refused
  const key = await keyFor(issuer, header.kid, now, fetcher);
  if (!key) return null;
  let signature;
  try { signature = b64url(parts[2]); } catch { return null; }
  const signed = new TextEncoder().encode(parts[0] + "." + parts[1]);
  const ok = await crypto.subtle.verify("RSASSA-PKCS1-v1_5", key, signature, signed);
  return ok ? "access:" + payload.sub : null;
};

/** @param {unknown} v @returns {v is string} */
export const validTeam = v => typeof v === "string" && /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(v);
/** Access AUD tags are 64 hex characters. @param {unknown} v @returns {v is string} */
export const validAud = v => typeof v === "string" && /^[0-9a-f]{64}$/.test(v);

const crypto = require("node:crypto");

const COOKIE_NAME = "hspos_p2_session";
const SESSION_TTL_SEC = 8 * 60 * 60;
const buckets = globalThis.__hsposP2RateLimit || new Map();
globalThis.__hsposP2RateLimit = buckets;

function allowedPhase2Origins() {
  const origins = new Set();
  if (process.env.VERCEL_ENV === "production") {
    origins.add("https://hspos-phase2.vercel.app");
  } else {
    origins.add("https://hspos-phase2-git-integration-wo-004-blessdachild-2816s-projects.vercel.app");
    if (process.env.VERCEL_URL) origins.add(`https://${process.env.VERCEL_URL}`);
  }
  return origins;
}

function requestOrigin(req) {
  const origin = typeof req.headers?.origin === "string" ? req.headers.origin : "";
  if (origin) return origin;
  const referer = typeof req.headers?.referer === "string" ? req.headers.referer : "";
  if (!referer) return "";
  try {
    return new URL(referer).origin;
  } catch {
    return "";
  }
}

function originAllowed(req) {
  return allowedPhase2Origins().has(requestOrigin(req));
}

function clientIp(req) {
  const forwarded = typeof req.headers?.["x-forwarded-for"] === "string" ? req.headers["x-forwarded-for"] : "";
  return forwarded.split(",")[0].trim() || "unknown";
}

function apiSecret() {
  return typeof process.env.HSPOS_API_SECRET === "string" ? process.env.HSPOS_API_SECRET : "";
}

function sign(secret, body) {
  return crypto.createHmac("sha256", secret).update(body).digest("base64url");
}

function createSessionToken(secret, now = Date.now()) {
  const payload = {
    sid: crypto.randomBytes(16).toString("hex"),
    iat: now,
    exp: now + SESSION_TTL_SEC * 1000,
  };
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  return { token: `${body}.${sign(secret, body)}`, payload };
}

function readSession(req, secret, now = Date.now()) {
  const cookie = typeof req.headers?.cookie === "string" ? req.headers.cookie : "";
  const match = cookie.split(";").map((part) => part.trim()).find((part) => part.startsWith(`${COOKIE_NAME}=`));
  if (!match || !secret) return null;
  const token = match.slice(COOKIE_NAME.length + 1);
  const [body, signature] = token.split(".");
  if (!body || !signature) return null;
  const expected = sign(secret, body);
  const left = Buffer.from(signature);
  const right = Buffer.from(expected);
  if (left.length !== right.length || !crypto.timingSafeEqual(left, right)) return null;
  try {
    const payload = JSON.parse(Buffer.from(body, "base64url").toString("utf8"));
    if (!payload?.sid || !payload?.exp || payload.exp < now) return null;
    return payload;
  } catch {
    return null;
  }
}

function sessionCookie(token) {
  return `${COOKIE_NAME}=${token}; Path=/; Max-Age=${SESSION_TTL_SEC}; HttpOnly; Secure; SameSite=Strict`;
}

function rateLimit(key, limit, windowMs, now = Date.now()) {
  const current = buckets.get(key);
  if (!current || current.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (current.count >= limit) return false;
  current.count += 1;
  return true;
}

function bodyTooLarge(req, maxBytes) {
  const length = Number(req.headers?.["content-length"] || 0);
  if (Number.isFinite(length) && length > maxBytes) return true;
  try {
    return Buffer.byteLength(JSON.stringify(req.body ?? {}), "utf8") > maxBytes;
  } catch {
    return true;
  }
}

function paidApiEnabled() {
  return process.env.HS_POS_PAID_API_ENABLED !== "false";
}

function requireCronSecret(req) {
  const secret = process.env.CRON_SECRET;
  const authHeader = req.headers?.authorization;
  return Boolean(secret) && authHeader === `Bearer ${secret}`;
}

module.exports = {
  allowedPhase2Origins,
  requestOrigin,
  originAllowed,
  clientIp,
  apiSecret,
  createSessionToken,
  readSession,
  sessionCookie,
  rateLimit,
  bodyTooLarge,
  paidApiEnabled,
  requireCronSecret,
};

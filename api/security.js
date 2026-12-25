const crypto = require("node:crypto");
const { Redis } = require("@upstash/redis");

const COOKIE_NAME = "hspos_p2_session";
const SESSION_TTL_SEC = 8 * 60 * 60;

function allowedPhase2Origins() {
  const origins = new Set();
  if (process.env.VERCEL_ENV === "production") {
    origins.add("https://hspos-phase2.vercel.app");
  } else {
    origins.add("https://hspos-phase2-git-integration-wo-004-blessdachild-2816s-projects.vercel.app");
    origins.add("https://hspos-phase2-git-portfolio-blessdachild-2816s-projects.vercel.app");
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

function paidAuthSecret() {
  return typeof process.env.HS_POS_PAID_API_AUTH === "string" ? process.env.HS_POS_PAID_API_AUTH : "";
}

function safeEqual(left, right) {
  const a = Buffer.from(String(left));
  const b = Buffer.from(String(right));
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

function requestAuthorized(req) {
  const secret = paidAuthSecret();
  const header = typeof req.headers?.authorization === "string" ? req.headers.authorization : "";
  return Boolean(secret) && safeEqual(header, `Bearer ${secret}`);
}

function sign(secret, body) {
  return crypto.createHmac("sha256", secret).update(body).digest("base64url");
}

function createSessionToken(secret, now = Date.now()) {
  const payload = {
    sid: crypto.randomBytes(16).toString("hex"),
    iat: now,
    exp: now + SESSION_TTL_SEC * 1000,
    auth: "paid",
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
  if (!safeEqual(signature, expected)) return null;
  try {
    const payload = JSON.parse(Buffer.from(body, "base64url").toString("utf8"));
    if (!payload?.sid || !payload?.exp || payload.exp < now || payload.auth !== "paid") return null;
    return payload;
  } catch {
    return null;
  }
}

function sessionCookie(token) {
  return `${COOKIE_NAME}=${token}; Path=/; Max-Age=${SESSION_TTL_SEC}; HttpOnly; Secure; SameSite=Strict`;
}

async function rateLimit(key, limit, windowMs) {
  try {
    const redis = globalThis.__hsposRedis || Redis.fromEnv();
    const redisKey = `hspos:rl:${key}`;
    const count = await redis.incr(redisKey);
    if (count === 1) {
      await redis.expire(redisKey, Math.max(1, Math.ceil(windowMs / 1000)));
    }
    return count <= limit;
  } catch {
    return false;
  }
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
  return process.env.HS_POS_PAID_API_ENABLED === "true";
}

function smsEnabled() {
  return paidApiEnabled() && process.env.HS_POS_SMS_ENABLED === "true";
}

function sessionCookiePresent(req, cookieName) {
  const cookie = typeof req.headers?.cookie === "string" ? req.headers.cookie : "";
  return cookie.split(";").map((part) => part.trim()).some((part) => part.startsWith(`${cookieName}=`));
}

function inviteDenied(req, cookieName) {
  const provided = requestAccessCode(req);
  if (provided) {
    return { error: "That invite code was not accepted.", accessRequired: true, invalid: true };
  }
  if (sessionCookiePresent(req, cookieName)) {
    return { error: "Your invite session expired. Enter the invite code again.", accessRequired: true, expired: true };
  }
  return { error: "Invite code required.", accessRequired: true };
}

function accessCode() {
  if (typeof process.env.HS_POS_ACCESS_CODE === "string" && process.env.HS_POS_ACCESS_CODE) {
    return process.env.HS_POS_ACCESS_CODE;
  }
  return typeof process.env.HS_POS_PAID_API_AUTH === "string" ? process.env.HS_POS_PAID_API_AUTH : "";
}

function requestAccessCode(req) {
  const bodyCode = typeof req.body?.accessCode === "string" ? req.body.accessCode : "";
  if (bodyCode) return bodyCode;
  const header = typeof req.headers?.authorization === "string" ? req.headers.authorization : "";
  return header.startsWith("Bearer ") ? header.slice(7) : "";
}

function accessAuthorized(req) {
  const expected = accessCode();
  const provided = requestAccessCode(req);
  return Boolean(expected) && Boolean(provided) && safeEqual(provided, expected);
}

function getRedis() {
  return globalThis.__hsposRedis || Redis.fromEnv();
}

function hashSecret(secret, value) {
  return crypto.createHmac("sha256", secret).update(String(value)).digest("hex");
}

async function incrementUsage(key, limit, windowMs) {
  return rateLimit(key, limit, windowMs);
}

const DAILY_SMS_CAP = 100;

async function consumeSmsQuota(day = new Date().toISOString().slice(0, 10)) {
  return rateLimit(`sms:global:${day}`, DAILY_SMS_CAP, 24 * 60 * 60 * 1000);
}

function requireCronSecret(req) {
  const secret = process.env.CRON_SECRET;
  const authHeader = req.headers?.authorization;
  return Boolean(secret) && authHeader === `Bearer ${secret}`;
}

function validateTwilioSignature(req, url, params) {
  const token = process.env.TWILIO_AUTH_TOKEN;
  const signature = typeof req.headers?.["x-twilio-signature"] === "string" ? req.headers["x-twilio-signature"] : "";
  if (!token || !signature || !url) return false;
  const data = Object.keys(params || {}).sort().reduce((acc, key) => acc + key + params[key], url);
  const expected = crypto.createHmac("sha1", token).update(Buffer.from(data, "utf8")).digest("base64");
  return safeEqual(signature, expected);
}

module.exports = {
  allowedPhase2Origins,
  requestOrigin,
  originAllowed,
  clientIp,
  apiSecret,
  paidAuthSecret,
  requestAuthorized,
  createSessionToken,
  readSession,
  sessionCookie,
  rateLimit,
  bodyTooLarge,
  paidApiEnabled,
  smsEnabled,
  inviteDenied,
  requireCronSecret,
  validateTwilioSignature,
  accessCode,
  accessAuthorized,
  getRedis,
  hashSecret,
  incrementUsage,
  consumeSmsQuota,
  DAILY_SMS_CAP,
};

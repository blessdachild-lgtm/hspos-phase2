import { consumeSmsQuota, getRedis, smsEnabled, validateTwilioSignature } from "./security.js";

const STOP_WORDS = new Set(["STOP", "STOPALL", "UNSUBSCRIBE", "CANCEL", "END", "QUIT"]);
const START_WORDS = new Set(["START", "UNSTOP", "YES"]);

function twiml(message) {
  const body = message
    ? `<?xml version="1.0" encoding="UTF-8"?><Response><Message>${message}</Message></Response>`
    : `<?xml version="1.0" encoding="UTF-8"?><Response></Response>`;
  return body;
}

function requestUrl(req) {
  const host = typeof req.headers?.["x-forwarded-host"] === "string"
    ? req.headers["x-forwarded-host"]
    : req.headers?.host;
  const proto = typeof req.headers?.["x-forwarded-proto"] === "string"
    ? req.headers["x-forwarded-proto"]
    : "https";
  return `${proto}://${host}${req.url || "/api/sms-inbound"}`;
}

function requestParams(req) {
  if (req.body && typeof req.body === "object" && !Buffer.isBuffer(req.body)) {
    return req.body;
  }
  if (typeof req.body === "string") {
    return Object.fromEntries(new URLSearchParams(req.body));
  }
  return {};
}

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }
  const params = requestParams(req);
  if (!validateTwilioSignature(req, requestUrl(req), params)) {
    return res.status(403).json({ error: "Forbidden" });
  }

  const from = typeof params.From === "string" ? params.From : "";
  const body = typeof params.Body === "string" ? params.Body.trim().toUpperCase() : "";
  res.setHeader("Content-Type", "text/xml");
  if (!smsEnabled()) {
    return res.status(200).send(twiml(""));
  }

  try {
    const redis = getRedis();
    if (from && STOP_WORDS.has(body)) {
      const existing = await redis.hgetall(`user:${from}`);
      if (existing) {
        await redis.hset(`user:${from}`, { ...existing, active: false, frequency: "off" });
      }
      const stopReply = (await consumeSmsQuota()) ? "HS-POS reminders are stopped. Reply START to resume." : "";
      return res.status(200).send(twiml(stopReply));
    }
    if (from && START_WORDS.has(body)) {
      const existing = await redis.hgetall(`user:${from}`);
      if (existing) {
        await redis.hset(`user:${from}`, {
          ...existing,
          active: true,
          frequency: existing.frequency === "off" ? "daily" : existing.frequency,
        });
      }
      const startReply = (await consumeSmsQuota()) ? "HS-POS reminders are active again." : "";
      return res.status(200).send(twiml(startReply));
    }
    return res.status(200).send(twiml(""));
  } catch {
    return res.status(503).send(twiml("HS-POS could not update reminder status. Please retry."));
  }
}

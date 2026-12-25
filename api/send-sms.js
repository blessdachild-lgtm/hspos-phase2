import {
  apiSecret,
  bodyTooLarge,
  clientIp,
  getRedis,
  originAllowed,
  paidApiEnabled,
  rateLimit,
  readSession,
} from "./security.js";
import { SMS_TEMPLATES } from "./sms-templates.js";

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }
  if (!paidApiEnabled()) {
    return res.status(503).json({ error: "SMS is unavailable." });
  }
  if (!originAllowed(req)) {
    return res.status(403).json({ error: "Forbidden" });
  }
  const session = readSession(req, apiSecret());
  if (!session) {
    return res.status(401).json({ error: "Authentication required." });
  }
  if (bodyTooLarge(req, 8 * 1024)) {
    return res.status(413).json({ error: "Request too large." });
  }

  const ip = clientIp(req);
  const day = new Date().toISOString().slice(0, 10);
  if (
    !(await rateLimit(`sms:10m:${session.sid}:${ip}`, 5, 10 * 60 * 1000)) ||
    !(await rateLimit(`sms:day:${ip}:${day}`, 10, 24 * 60 * 60 * 1000)) ||
    !(await rateLimit(`sms:global:${day}`, 100, 24 * 60 * 60 * 1000))
  ) {
    return res.status(429).json({ error: "Too many requests." });
  }

  if (typeof req.body?.message === "string") {
    return res.status(400).json({ error: "Custom message text is not accepted." });
  }
  const template = req.body?.template;
  if (template !== "confirmation") {
    return res.status(400).json({ error: "Unknown SMS template." });
  }

  const redis = getRedis();
  try {
    const phones = await redis.smembers("registered_users");
    let owned = null;
    for (const phone of phones || []) {
      const user = await redis.hgetall(`user:${phone}`);
      if (user && user.sessionId === session.sid && (user.verified === true || user.verified === "true")) {
        owned = phone;
        break;
      }
    }
    if (!owned) {
      return res.status(403).json({ error: "Forbidden" });
    }

    const accountSid = process.env.TWILIO_ACCOUNT_SID;
    const authToken = process.env.TWILIO_AUTH_TOKEN;
    const from = process.env.TWILIO_PHONE_NUMBER;
    if (!accountSid || !authToken || !from) {
      return res.status(503).json({ error: "SMS is unavailable." });
    }

    const response = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${accountSid}/Messages.json`, {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
        Authorization: "Basic " + Buffer.from(`${accountSid}:${authToken}`).toString("base64"),
      },
      body: new URLSearchParams({ To: owned, From: from, Body: SMS_TEMPLATES.confirmation }).toString(),
    });
    if (!response.ok) {
      return res.status(502).json({ error: "Failed to send SMS" });
    }
    return res.status(200).json({ success: true });
  } catch {
    return res.status(503).json({ error: "SMS is unavailable." });
  }
}

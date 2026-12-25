import { Redis } from "@upstash/redis";
import {
  apiSecret,
  bodyTooLarge,
  clientIp,
  originAllowed,
  paidApiEnabled,
  rateLimit,
  readSession,
} from "./security.js";

const redis = Redis.fromEnv();
const phoneRegex = /^\+1\d{10}$/;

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
    !(await rateLimit(`sms:day:${ip}:${day}`, 10, 24 * 60 * 60 * 1000))
  ) {
    return res.status(429).json({ error: "Too many requests." });
  }

  const { to, message } = req.body || {};
  if (!to || !message || typeof message !== "string" || message.length > 480) {
    return res.status(400).json({ error: "Missing required fields: to, message" });
  }
  if (!phoneRegex.test(to)) {
    return res.status(400).json({ error: "Invalid phone number format. Use +1XXXXXXXXXX" });
  }

  try {
    const registered = await redis.sismember("registered_users", to);
    if (!registered) {
      return res.status(403).json({ error: "Forbidden" });
    }
  } catch {
    return res.status(503).json({ error: "SMS is unavailable." });
  }

  const accountSid = process.env.TWILIO_ACCOUNT_SID;
  const authToken = process.env.TWILIO_AUTH_TOKEN;
  const from = process.env.TWILIO_PHONE_NUMBER;
  if (!accountSid || !authToken || !from) {
    return res.status(503).json({ error: "SMS is unavailable." });
  }

  try {
    const twilioUrl = `https://api.twilio.com/2010-04-01/Accounts/${accountSid}/Messages.json`;
    const body = new URLSearchParams({ To: to, From: from, Body: message });
    const response = await fetch(twilioUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
        Authorization: "Basic " + Buffer.from(`${accountSid}:${authToken}`).toString("base64"),
      },
      body: body.toString(),
    });
    const data = await response.json();
    if (!response.ok) {
      return res.status(response.status).json({ error: "Failed to send SMS" });
    }
    return res.status(200).json({ success: true, sid: data.sid });
  } catch {
    return res.status(500).json({ error: "Internal server error" });
  }
}

import {
  apiSecret,
  bodyTooLarge,
  clientIp,
  getRedis,
  hashSecret,
  originAllowed,
  paidApiEnabled,
  rateLimit,
  readSession,
  consumeSmsQuota,
} from "./security.js";
import { SMS_TEMPLATES } from "./sms-templates.js";

async function sendTwilio(to, body) {
  const accountSid = process.env.TWILIO_ACCOUNT_SID;
  const authToken = process.env.TWILIO_AUTH_TOKEN;
  const from = process.env.TWILIO_PHONE_NUMBER;
  if (!accountSid || !authToken || !from) return { ok: false };
  const twilioRes = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${accountSid}/Messages.json`, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
      Authorization: "Basic " + Buffer.from(`${accountSid}:${authToken}`).toString("base64"),
    },
    body: new URLSearchParams({ To: to, From: from, Body: body }).toString(),
  });
  return { ok: twilioRes.ok };
}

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
  const secret = apiSecret();
  const session = readSession(req, secret);
  if (!session) {
    return res.status(401).json({ error: "Authentication required." });
  }
  if (bodyTooLarge(req, 8 * 1024)) {
    return res.status(413).json({ error: "Request too large." });
  }
  if (!(await rateLimit(`verify:${session.sid}:${clientIp(req)}`, 8, 10 * 60 * 1000))) {
    return res.status(429).json({ error: "Too many requests." });
  }

  const phoneNumber = typeof req.body?.phoneNumber === "string" ? req.body.phoneNumber : "";
  const code = typeof req.body?.code === "string" ? req.body.code.trim() : "";
  const digits = phoneNumber.replace(/\D/g, "");
  const formatted = digits.length === 10 ? `+1${digits}` : phoneNumber;
  if (!/^\+1\d{10}$/.test(formatted) || !/^\d{6}$/.test(code)) {
    return res.status(400).json({ error: "Invalid verification request." });
  }

  const redis = getRedis();
  try {
    const pending = await redis.hgetall(`pending:${formatted}`);
    if (!pending || pending.sessionId !== session.sid) {
      return res.status(403).json({ error: "No pending verification for this session." });
    }
    if (Number(pending.expiresAt) < Date.now()) {
      return res.status(400).json({ error: "Verification code expired." });
    }
    const attempts = Number(pending.attempts || 0) + 1;
    if (attempts > 5) {
      return res.status(429).json({ error: "Too many verification attempts." });
    }
    if (pending.codeHash !== hashSecret(secret, code)) {
      await redis.hset(`pending:${formatted}`, { ...pending, attempts });
      return res.status(401).json({ error: "Verification code did not match." });
    }

    const existing = await redis.hgetall(`user:${formatted}`);
    const reclaim = pending.reclaim === true || pending.reclaim === "true";
    const preserve = reclaim || pending.preserveProgress === true || pending.preserveProgress === "true";
    const stored = {
      phoneNumber: formatted,
      moduleId: pending.moduleId || existing?.moduleId || "state",
      frequency: pending.frequency || existing?.frequency || "daily",
      dayIndex: Number(pending.dayIndex || existing?.dayIndex || 0),
      registeredAt: preserve && existing?.registeredAt ? existing.registeredAt : new Date().toISOString(),
      lastSent: preserve ? (pending.lastSent || existing?.lastSent || null) : null,
      active: preserve ? !(pending.frequency === "off" || pending.active === false || pending.active === "false") : pending.frequency !== "off",
      verified: true,
      sessionId: session.sid,
      arcComplete: preserve ? (pending.arcComplete === true || pending.arcComplete === "true" || existing?.arcComplete === true || existing?.arcComplete === "true") : false,
    };
    await redis.hset(`user:${formatted}`, stored);
    await redis.sadd("registered_users", formatted);
    await redis.del(`pending:${formatted}`);

    let smsSent = false;
    if (!reclaim && pending.frequency !== "off") {
      if (!(await consumeSmsQuota())) {
        return res.status(200).json({
          success: true,
          verified: true,
          smsSent: false,
          confirmationDeferred: true,
          frequency: stored.frequency,
          moduleId: stored.moduleId,
          dayIndex: stored.dayIndex,
          reclaim,
        });
      }
      const sent = await sendTwilio(formatted, SMS_TEMPLATES.confirmation);
      smsSent = sent.ok;
    }
    return res.status(200).json({
      success: true,
      verified: true,
      smsSent,
      reclaim,
      frequency: stored.frequency,
      moduleId: stored.moduleId,
      dayIndex: stored.dayIndex,
    });
  } catch {
    return res.status(500).json({ error: "Verification failed" });
  }
}

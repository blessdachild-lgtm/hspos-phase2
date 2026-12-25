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

const ALLOWED_FREQUENCIES = new Set(["daily", "alternate", "off"]);
const ALLOWED_MODULES = new Set(["state", "identity", "decision", "calibration"]);

function formatPhone(phoneNumber) {
  let formatted = String(phoneNumber || "").replace(/\D/g, "");
  if (formatted.length === 10) formatted = `+1${formatted}`;
  else if (formatted.length === 11 && formatted.startsWith("1")) formatted = `+${formatted}`;
  else if (!String(phoneNumber || "").startsWith("+")) formatted = `+1${formatted}`;
  else formatted = phoneNumber;
  return formatted;
}

async function sendTwilio(to, body) {
  const accountSid = process.env.TWILIO_ACCOUNT_SID;
  const authToken = process.env.TWILIO_AUTH_TOKEN;
  const from = process.env.TWILIO_PHONE_NUMBER;
  if (!accountSid || !authToken || !from) {
    return { ok: false, error: "SMS is unavailable." };
  }
  const twilioUrl = `https://api.twilio.com/2010-04-01/Accounts/${accountSid}/Messages.json`;
  const twilioRes = await fetch(twilioUrl, {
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
  const ip = clientIp(req);
  const day = new Date().toISOString().slice(0, 10);
  if (
    !(await rateLimit(`reg:10m:${session.sid}:${ip}`, 5, 10 * 60 * 1000)) ||
    !(await rateLimit(`reg:day:${ip}:${day}`, 8, 24 * 60 * 60 * 1000))
  ) {
    return res.status(429).json({ error: "Too many requests." });
  }

  const { phoneNumber, moduleId, frequency } = req.body || {};
  if (frequency != null && !ALLOWED_FREQUENCIES.has(frequency)) {
    return res.status(400).json({ error: "Invalid reminder frequency" });
  }
  if (moduleId != null && !ALLOWED_MODULES.has(moduleId)) {
    return res.status(400).json({ error: "Invalid module" });
  }
  if (!phoneNumber) {
    return res.status(400).json({ error: "Phone number required" });
  }

  const formatted = formatPhone(phoneNumber);
  if (!/^\+1\d{10}$/.test(formatted)) {
    return res.status(400).json({ error: "Invalid US phone number" });
  }

  const redis = getRedis();

  try {
    const existing = await redis.hgetall(`user:${formatted}`);
    const ownsExisting = existing && (existing.sessionId === session.sid) && (existing.verified === true || existing.verified === "true");

    const verifiedExisting = existing && (existing.verified === true || existing.verified === "true");
    const reclaimNeeded = verifiedExisting && existing.sessionId && existing.sessionId !== session.sid;

    if (req.body.update) {
      if (!ownsExisting && !reclaimNeeded) {
        return res.status(403).json({ error: "This session cannot change that number." });
      }
      if (reclaimNeeded) {
        if (!(await consumeSmsQuota(day))) {
          return res.status(429).json({ error: "Too many requests." });
        }
        const code = String(Math.floor(100000 + Math.random() * 900000));
        await redis.hset(`pending:${formatted}`, {
          phoneNumber: formatted,
          sessionId: session.sid,
          moduleId: existing.moduleId || moduleId || "state",
          frequency: existing.frequency || "daily",
          dayIndex: existing.dayIndex || 0,
          arcComplete: existing.arcComplete || false,
          lastSent: existing.lastSent || "",
          active: existing.active,
          reclaim: true,
          codeHash: hashSecret(secret, code),
          expiresAt: Date.now() + 10 * 60 * 1000,
          attempts: 0,
        });
        const sent = await sendTwilio(formatted, SMS_TEMPLATES.verification(code));
        if (!sent.ok) {
          return res.status(502).json({ error: "Verification text could not be sent." });
        }
        return res.status(200).json({ success: true, verificationRequired: true, reclaim: true, smsSent: true });
      }
      const nextFrequency = frequency || existing.frequency || "daily";
      const enabling = nextFrequency !== "off" && (existing.active === false || existing.active === "false" || existing.frequency === "off");
      if (enabling) {
        if (!(await consumeSmsQuota(day))) {
          return res.status(429).json({ error: "Too many requests." });
        }
        const code = String(Math.floor(100000 + Math.random() * 900000));
        await redis.hset(`pending:${formatted}`, {
          phoneNumber: formatted,
          sessionId: session.sid,
          moduleId: moduleId || existing.moduleId || "state",
          frequency: nextFrequency,
          dayIndex: typeof req.body.dayIndex === "number" ? req.body.dayIndex : existing.dayIndex || 0,
          arcComplete: existing.arcComplete || false,
          lastSent: existing.lastSent || "",
          preserveProgress: true,
          codeHash: hashSecret(secret, code),
          expiresAt: Date.now() + 10 * 60 * 1000,
          attempts: 0,
        });
        const sent = await sendTwilio(formatted, SMS_TEMPLATES.verification(code));
        if (!sent.ok) {
          return res.status(502).json({ error: "Verification text could not be sent." });
        }
        return res.status(200).json({ success: true, verificationRequired: true, smsSent: true });
      }
      await redis.hset(`user:${formatted}`, {
        ...existing,
        moduleId: moduleId || existing.moduleId,
        dayIndex: typeof req.body.dayIndex === "number" ? req.body.dayIndex : existing.dayIndex,
        frequency: nextFrequency,
        active: nextFrequency === "off" ? false : existing.active,
        arcComplete: req.body.arcComplete === true ? true : existing.arcComplete,
      });
      return res.status(200).json({ success: true, updated: true });
    }

    if (reclaimNeeded) {
      if (!(await consumeSmsQuota(day))) {
        return res.status(429).json({ error: "Too many requests." });
      }
      const code = String(Math.floor(100000 + Math.random() * 900000));
      await redis.hset(`pending:${formatted}`, {
        phoneNumber: formatted,
        sessionId: session.sid,
        moduleId: existing.moduleId || moduleId || "state",
        frequency: existing.frequency || frequency || "daily",
        dayIndex: existing.dayIndex || 0,
        arcComplete: existing.arcComplete || false,
        lastSent: existing.lastSent || "",
        active: existing.active,
        reclaim: true,
        codeHash: hashSecret(secret, code),
        expiresAt: Date.now() + 10 * 60 * 1000,
        attempts: 0,
      });
      const sent = await sendTwilio(formatted, SMS_TEMPLATES.verification(code));
      if (!sent.ok) {
        return res.status(502).json({ error: "Verification text could not be sent." });
      }
      return res.status(200).json({ success: true, verificationRequired: true, reclaim: true, smsSent: true });
    }

    const chosenFrequency = frequency || "daily";
    if (!(await consumeSmsQuota(day))) {
      return res.status(429).json({ error: "Too many requests." });
    }

    const code = String(Math.floor(100000 + Math.random() * 900000));
    await redis.hset(`pending:${formatted}`, {
      phoneNumber: formatted,
      sessionId: session.sid,
      moduleId: moduleId || "state",
      frequency: chosenFrequency,
      dayIndex: 0,
      codeHash: hashSecret(secret, code),
      expiresAt: Date.now() + 10 * 60 * 1000,
      attempts: 0,
    });
    const sent = await sendTwilio(formatted, SMS_TEMPLATES.verification(code));
    if (!sent.ok) {
      return res.status(502).json({ error: "Verification text could not be sent." });
    }
    return res.status(200).json({ success: true, verificationRequired: true, smsSent: true });
  } catch {
    return res.status(500).json({ error: "Registration failed" });
  }
}

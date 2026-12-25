import { getRedis, consumeSmsQuota } from "./security.js";
import { reminderUrl } from "./sms-templates.js";

const PRESENCE_MESSAGES = {
  state: [
    "You're not trying to feel calmer today. You're teaching your body a repeatable baseline. Whether it works or not is irrelevant. Run the cycle.",
    "If you can't notice state shifts when nothing is at stake, you will miss them when it matters. Today is about noticing, not correcting.",
    "One cycle before entry. Not ten minutes. Not optimization. Regulation happens before contact or not at all.",
    "Today you're hunting for your spike signature. When it fires, don't fix it. Name it.",
    "MIRP must run during the spike, not after. Post-event awareness doesn't count.",
    "This is a real interaction. Manufactured reps don't install the system.",
    "You're not proving calm. You're proving recoverability. Catch, downshift, stay in, exit clean.",
  ],
  identity: [
    "Write this down. If it stays in your head, it won't hold under pressure.",
    "The exact moment the anchor weakens is the data. Don't smooth it. Locate it.",
    "Today is abstinence. Warmth comes back later. Right now you're isolating the habit.",
    "Interest is not a cue to escalate. Hold the same pace you had before it appeared.",
    "Validation today is currency, not comfort. If no one invested, nothing is owed.",
    "Correct with a pause, not performance. If you have to prove, the anchor slipped.",
    "Identity stability is proven when the room doesn't reward you.",
  ],
  decision: [
    "Every opening you don't take counts. Avoidance dressed as thinking is still avoidance.",
    "Find the exact sentence your brain uses. Once named, the script loses leverage.",
    "Three seconds is not time to decide. It's the window before the script closes it.",
    "First valid opening. No scanning. No rehearsing. Move.",
    "Today removes doubt. If the bottleneck was ability, volume would collapse you. It won't.",
    "State, Identity, Decision all run today. If one engine stalls, the loop breaks.",
    "Be precise. Which window closed because the script ran?",
  ],
  calibration: [
    "You are not broken. You're biased. Today isolates the distortion.",
    "If you can't name the signals, you will read emotion instead of evidence.",
    "No investment today. Accuracy improves when your ego is idle.",
    "Whatever you read, discount it once. This corrects for overperception.",
    "One test. One read. Then act or exit. Re-testing is force.",
    "Advance when signals cluster — not when you feel ready.",
    "Exit quality reveals calibration quality. Staying too long is misread data.",
  ],
};

const MODULE_TITLES = {
  state: "State Regulation",
  identity: "Identity & Foundation",
  decision: "Decision Engine",
  calibration: "Signal Calibration",
};

const DAY_TITLES = {
  state: ["Baseline Calibration", "State Awareness", "Pre-Contact Regulation", "Mid-Contact Awareness", "First MIRP Dry Run", "Sustained Regulation Rep", "System Test"],
  identity: ["Identity Audit", "Pressure Test the Anchor", "The Withhold Rep", "Pace Lock Under Green Signal", "Exchange vs. Give", "Full Loop With Identity Monitoring", "Outcome Independence Test"],
  decision: ["The Hesitation Audit", "Name the Override Script", "The 3-Second Rule", "Satisficing Under Pressure", "Multi-Rep Volume Day", "Full Loop Integration", "Missed Window Accountability"],
  calibration: ["Inflation Audit", "Signal Vocabulary Installation", "Observation-Only Rep", "Live Read With Discount", "The Yellow Test", "Advance Timing Rep", "Clean Exit Test"],
};

export function utcDateStamp(value = new Date()) {
  return new Date(value).toISOString().slice(0, 10);
}

export function calendarDaysBetween(earlier, later = new Date()) {
  const start = Date.parse(`${utcDateStamp(earlier)}T00:00:00.000Z`);
  const end = Date.parse(`${utcDateStamp(later)}T00:00:00.000Z`);
  return Math.round((end - start) / 86400000);
}

export function shouldSendReminder(user, now = new Date()) {
  if (!user || user.active === false || user.active === "false") return false;
  if (user.verified !== true && user.verified !== "true") return false;
  if (user.frequency === "off") return false;
  if (user.arcComplete === true || user.arcComplete === "true") return false;
  const dayIndex = Number.parseInt(user.dayIndex, 10) || 0;
  if (dayIndex > 6) return false;
  if (user.lastSent && utcDateStamp(user.lastSent) === utcDateStamp(now)) return false;
  if (user.frequency === "alternate" && user.lastSent && calendarDaysBetween(user.lastSent, now) < 2) return false;
  return true;
}

export function buildMessage(moduleId, dayIndex) {
  const mod = MODULE_TITLES[moduleId] ? moduleId : "state";
  const day = Math.min(Math.max(Number.parseInt(dayIndex, 10) || 0, 0), 6);
  const title = MODULE_TITLES[mod];
  const dayTitle = DAY_TITLES[mod][day];
  const presence = PRESENCE_MESSAGES[mod][day];
  return `HS-POS · ${title} · Day ${day + 1}: ${dayTitle}\n\n${presence}\n\n${reminderUrl()}?module=${mod}`;
}

export default async function handler(req, res) {
  const authHeader = req.headers["authorization"];
  if (!process.env.CRON_SECRET || authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return res.status(401).json({ error: "Unauthorized" });
  }
  if (process.env.HS_POS_PAID_API_ENABLED !== "true" || process.env.HS_POS_SMS_ENABLED !== "true") {
    return res.status(503).json({ error: "SMS is unavailable." });
  }

  const accountSid = process.env.TWILIO_ACCOUNT_SID;
  const authToken = process.env.TWILIO_AUTH_TOKEN;
  const from = process.env.TWILIO_PHONE_NUMBER;
  const redis = getRedis();

  try {
    const phones = await redis.smembers("registered_users");
    if (!phones || phones.length === 0) {
      return res.status(200).json({ message: "No registered users", sent: 0 });
    }

    const results = { sent: 0, skipped: 0, failed: 0, errors: [] };
    const now = new Date();
    const day = utcDateStamp(now);

    for (const phone of phones) {
      try {
        const user = await redis.hgetall(`user:${phone}`);
        if (!shouldSendReminder(user, now)) {
          results.skipped++;
          continue;
        }
        if (!(await consumeSmsQuota(day))) {
          results.failed++;
          continue;
        }

        const message = buildMessage(user.moduleId, user.dayIndex);
        const twilioRes = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${accountSid}/Messages.json`, {
          method: "POST",
          headers: {
            "Content-Type": "application/x-www-form-urlencoded",
            Authorization: "Basic " + Buffer.from(`${accountSid}:${authToken}`).toString("base64"),
          },
          body: new URLSearchParams({ To: phone, From: from, Body: message }).toString(),
        });

        if (twilioRes.ok) {
          await redis.hset(`user:${phone}`, { lastSent: now.toISOString() });
          results.sent++;
        } else {
          const err = await twilioRes.json();
          results.failed++;
          results.errors.push({ phone: phone.slice(-4), error: err.message });
        }
        await new Promise((resolve) => setTimeout(resolve, 1000));
      } catch (userError) {
        results.failed++;
        results.errors.push({ error: userError.message });
      }
    }

    return res.status(200).json({
      success: true,
      total: phones.length,
      ...results,
    });
  } catch {
    return res.status(500).json({ error: "Cron job failed" });
  }
}

import {
  accessAuthorized,
  apiSecret,
  clientIp,
  createSessionToken,
  originAllowed,
  paidApiEnabled,
  rateLimit,
  readSession,
  sessionCookie,
} from "./security.js";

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
  if (!secret) {
    return res.status(503).json({ error: "SMS is unavailable." });
  }
  if (!(await rateLimit(`session:${clientIp(req)}`, 30, 10 * 60 * 1000))) {
    return res.status(429).json({ error: "Too many requests." });
  }
  if (readSession(req, secret)) {
    return res.status(200).json({ ok: true });
  }
  if (!accessAuthorized(req)) {
    return res.status(401).json({ error: "Access code required.", accessRequired: true });
  }
  const { token } = createSessionToken(secret);
  res.setHeader("Set-Cookie", sessionCookie(token));
  return res.status(200).json({ ok: true });
}

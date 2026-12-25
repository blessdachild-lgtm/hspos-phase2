import test from "node:test";
import assert from "node:assert/strict";
import {
  createSessionToken,
  originAllowed,
  paidApiEnabled,
  readSession,
  requestAuthorized,
  requireCronSecret,
} from "../api/security.js";

test("phase 2 session tokens verify and reject tampering", () => {
  process.env.HSPOS_API_SECRET = "test-secret";
  process.env.VERCEL_ENV = "preview";
  const { token } = createSessionToken("test-secret");
  const req = { headers: { cookie: `hspos_p2_session=${token}` } };
  assert.equal(readSession(req, "test-secret")?.sid.length, 32);
  assert.equal(readSession({ headers: { cookie: `hspos_p2_session=${token}x` } }, "test-secret"), null);
});

test("phase 2 origin checks stay exact", () => {
  process.env.VERCEL_ENV = "preview";
  assert.equal(originAllowed({ headers: { origin: "https://hspos-phase2-git-integration-wo-004-blessdachild-2816s-projects.vercel.app" } }), true);
  assert.equal(originAllowed({ headers: { origin: "https://hspos-phase2-git-portfolio-blessdachild-2816s-projects.vercel.app" } }), true);
  assert.equal(originAllowed({ headers: { origin: "https://hspos-phase2.vercel.app" } }), false);
  process.env.VERCEL_ENV = "production";
  assert.equal(originAllowed({ headers: { origin: "https://hspos-phase2.vercel.app" } }), true);
  assert.equal(originAllowed({ headers: { origin: "https://hspos-phase2-git-integration-wo-004-blessdachild-2816s-projects.vercel.app" } }), false);
});

test("cron endpoints fail closed without a configured secret", () => {
  const previous = process.env.CRON_SECRET;
  delete process.env.CRON_SECRET;
  assert.equal(requireCronSecret({ headers: { authorization: "Bearer anything" } }), false);
  process.env.CRON_SECRET = "cron-secret";
  assert.equal(requireCronSecret({ headers: { authorization: "Bearer cron-secret" } }), true);
  assert.equal(requireCronSecret({ headers: {} }), false);
  process.env.CRON_SECRET = previous;
});

test("paid API access stays disabled unless explicitly enabled", () => {
  const previous = process.env.HS_POS_PAID_API_ENABLED;
  delete process.env.HS_POS_PAID_API_ENABLED;
  assert.equal(paidApiEnabled(), false);
  process.env.HS_POS_PAID_API_ENABLED = "false";
  assert.equal(paidApiEnabled(), false);
  process.env.HS_POS_PAID_API_ENABLED = "true";
  assert.equal(paidApiEnabled(), true);
  process.env.HS_POS_PAID_API_ENABLED = previous;
});

test("access authorization fails closed without a configured code", async () => {
  const { accessAuthorized } = await import("../api/security.js");
  const previous = process.env.HS_POS_PAID_API_AUTH;
  delete process.env.HS_POS_PAID_API_AUTH;
  delete process.env.HS_POS_ACCESS_CODE;
  assert.equal(accessAuthorized({ body: { accessCode: "anything" }, headers: {} }), false);
  process.env.HS_POS_PAID_API_AUTH = "test-auth";
  assert.equal(accessAuthorized({ body: { accessCode: "test-auth" }, headers: {} }), true);
  process.env.HS_POS_PAID_API_AUTH = previous;
});

test("paid session authorization helper still rejects a missing testing secret", () => {
  const previous = process.env.HS_POS_PAID_API_AUTH;
  delete process.env.HS_POS_PAID_API_AUTH;
  assert.equal(requestAuthorized({ headers: { authorization: "Bearer anything" } }), false);
  process.env.HS_POS_PAID_API_AUTH = "test-auth";
  assert.equal(requestAuthorized({ headers: {} }), false);
  assert.equal(requestAuthorized({ headers: { authorization: "Bearer test-auth" } }), true);
  process.env.HS_POS_PAID_API_AUTH = previous;
});

test("twilio inbound signatures fail closed without a configured token", async () => {
  const { validateTwilioSignature } = await import("../api/security.js");
  const previous = process.env.TWILIO_AUTH_TOKEN;
  delete process.env.TWILIO_AUTH_TOKEN;
  assert.equal(validateTwilioSignature({ headers: { "x-twilio-signature": "abc" } }, "https://example.test/api/sms-inbound", { Body: "STOP" }), false);
  process.env.TWILIO_AUTH_TOKEN = previous;
});

test("anonymous session cookies without a paid authorization claim are rejected", () => {
  process.env.HSPOS_API_SECRET = "test-secret";
  const { token } = createSessionToken("test-secret");
  assert.equal(readSession({ headers: { cookie: `hspos_p2_session=${token}` } }, "test-secret")?.auth, "paid");
  const anonymous = Buffer.from(JSON.stringify({ sid: "abc", exp: Date.now() + 10000 })).toString("base64url");
  assert.equal(readSession({ headers: { cookie: `hspos_p2_session=${anonymous}.sig` } }, "test-secret"), null);
});

import test from "node:test";
import assert from "node:assert/strict";
import { createSessionToken } from "../api/security.js";
import registerPhone from "../api/register-phone.js";
import sendSms from "../api/send-sms.js";
import dailySms, { buildMessage, shouldSendReminder, calendarDaysBetween } from "../api/daily-sms.js";
import sessionHandler from "../api/session.js";
import inboundSms from "../api/sms-inbound.js";
import verifyPhone from "../api/verify-phone.js";
import { hashSecret } from "../api/security.js";
import crypto from "node:crypto";

function memoryRedis() {
  const hashes = new Map();
  const sets = new Map();
  const kv = new Map();
  return {
    hashes,
    sets,
    async incr(key) {
      const next = (kv.get(key) || 0) + 1;
      kv.set(key, next);
      return next;
    },
    async expire() { return 1; },
    async hgetall(key) { return hashes.get(key) || null; },
    async hset(key, value) { hashes.set(key, { ...(hashes.get(key) || {}), ...value }); },
    async sadd(key, value) {
      const set = sets.get(key) || new Set();
      set.add(value);
      sets.set(key, set);
    },
    async sismember(key, value) { return (sets.get(key) || new Set()).has(value) ? 1 : 0; },
    async smembers(key) { return [...(sets.get(key) || [])]; },
    async del(key) { hashes.delete(key); kv.delete(key); },
  };
}

function mockRes() {
  return {
    statusCode: 200,
    body: null,
    headers: {},
    status(code) { this.statusCode = code; return this; },
    json(payload) { this.body = payload; return this; },
    send(payload) { this.body = payload; return this; },
    setHeader(key, value) { this.headers[key] = value; },
  };
}

function authedReq(token, body = {}) {
  return {
    method: "POST",
    headers: {
      origin: "https://hspos-phase2-git-integration-wo-004-blessdachild-2816s-projects.vercel.app",
      cookie: `hspos_p2_session=${token}`,
    },
    body,
  };
}

test("session requires an access code before issuing a paid cookie", async () => {
  process.env.HSPOS_API_SECRET = "test-secret";
  process.env.HS_POS_PAID_API_ENABLED = "true";
  process.env.HS_POS_PAID_API_AUTH = "test-auth";
  process.env.VERCEL_ENV = "preview";
  globalThis.__hsposRedis = memoryRedis();
  const denied = mockRes();
  await sessionHandler({
    method: "POST",
    headers: { origin: "https://hspos-phase2-git-integration-wo-004-blessdachild-2816s-projects.vercel.app" },
    body: {},
  }, denied);
  assert.equal(denied.statusCode, 401);
  assert.equal(denied.body.accessRequired, true);

  const allowed = mockRes();
  await sessionHandler({
    method: "POST",
    headers: { origin: "https://hspos-phase2-git-integration-wo-004-blessdachild-2816s-projects.vercel.app" },
    body: { accessCode: "test-auth" },
  }, allowed);
  assert.equal(allowed.statusCode, 200);
});

test("registration cannot change another session's number or send custom SMS text", async () => {
  process.env.HSPOS_API_SECRET = "test-secret";
  process.env.HS_POS_PAID_API_ENABLED = "true";
  process.env.VERCEL_ENV = "preview";
  process.env.TWILIO_ACCOUNT_SID = "sid";
  process.env.TWILIO_AUTH_TOKEN = "token";
  process.env.TWILIO_PHONE_NUMBER = "+15555550100";
  const redis = memoryRedis();
  globalThis.__hsposRedis = redis;
  const first = createSessionToken("test-secret");
  const second = createSessionToken("test-secret");
  await redis.hset("user:+15555550123", {
    phoneNumber: "+15555550123",
    sessionId: first.payload.sid,
    verified: true,
    active: true,
    frequency: "daily",
    moduleId: "state",
    dayIndex: 0,
  });
  await redis.sadd("registered_users", "+15555550123");

  const stolen = mockRes();
  await registerPhone(authedReq(second.token, {
    phoneNumber: "+15555550123",
    frequency: "off",
    update: true,
  }), stolen);
  assert.equal(stolen.statusCode, 403);

  const custom = mockRes();
  await sendSms(authedReq(first.token, { to: "+15555550123", message: "spam" }), custom);
  assert.equal(custom.statusCode, 400);
});

test("off registration requires ownership verification and does not send a confirmation text", async () => {
  process.env.HSPOS_API_SECRET = "test-secret";
  process.env.HS_POS_PAID_API_ENABLED = "true";
  process.env.VERCEL_ENV = "preview";
  process.env.TWILIO_ACCOUNT_SID = "sid";
  process.env.TWILIO_AUTH_TOKEN = "token";
  process.env.TWILIO_PHONE_NUMBER = "+15555550100";
  globalThis.__hsposRedis = memoryRedis();
  const bodies = [];
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (_url, options) => {
    bodies.push(String(options.body));
    return { ok: true, json: async () => ({}) };
  };
  const { token } = createSessionToken("test-secret");
  const res = mockRes();
  await registerPhone(authedReq(token, { phoneNumber: "5555550123", frequency: "off", moduleId: "state" }), res);
  globalThis.fetch = originalFetch;
  assert.equal(res.statusCode, 200);
  assert.equal(res.body.verificationRequired, true);
  assert.equal(bodies.length, 1);
  const sentBody = new URLSearchParams(bodies[0]).get("Body") || "";
  assert.match(sentBody, /verification code/i);
  assert.doesNotMatch(sentBody, /reminders are set up/i);
});

test("paid SMS paths stay closed when paid access is disabled", async () => {
  process.env.HS_POS_PAID_API_ENABLED = "false";
  process.env.HSPOS_API_SECRET = "test-secret";
  process.env.VERCEL_ENV = "preview";
  const { token } = createSessionToken("test-secret");
  const res = mockRes();
  await registerPhone(authedReq(token, { phoneNumber: "5555550123", frequency: "daily", update: true }), res);
  assert.equal(res.statusCode, 503);
  process.env.HS_POS_PAID_API_ENABLED = "true";
});

test("alternate-day schedule uses calendar days and assigned-module content stops after day 7", () => {
  assert.equal(calendarDaysBetween("2026-01-01T13:00:00.000Z", "2026-01-02T13:00:00.000Z"), 1);
  assert.equal(calendarDaysBetween("2026-01-01T13:00:00.000Z", "2026-01-03T13:00:00.000Z"), 2);
  assert.equal(shouldSendReminder({
    active: true, verified: true, frequency: "alternate", lastSent: "2026-01-01T13:00:00.000Z", dayIndex: 1,
  }, new Date("2026-01-02T13:00:00.000Z")), false);
  assert.equal(shouldSendReminder({
    active: true, verified: true, frequency: "alternate", lastSent: "2026-01-01T13:00:00.000Z", dayIndex: 1,
  }, new Date("2026-01-03T13:00:00.000Z")), true);
  assert.equal(shouldSendReminder({
    active: true, verified: true, frequency: "daily", dayIndex: 7, arcComplete: true,
  }), false);
  const message = buildMessage("state", 6);
  assert.match(message, /State Regulation · Day 7/);
  assert.doesNotMatch(message, /Identity/);
});

test("STOP is not acknowledged as successful when reminder storage fails", async () => {
  process.env.TWILIO_AUTH_TOKEN = "twilio-token";
  const redis = memoryRedis();
  redis.hgetall = async () => { throw new Error("redis down"); };
  globalThis.__hsposRedis = redis;
  const params = { From: "+15555550123", Body: "STOP" };
  const url = "https://hspos-phase2-git-integration-wo-004-blessdachild-2816s-projects.vercel.app/api/sms-inbound";
  const data = Object.keys(params).sort().reduce((acc, key) => acc + key + params[key], url);
  const signature = crypto.createHmac("sha1", "twilio-token").update(Buffer.from(data, "utf8")).digest("base64");
  const res = mockRes();
  await inboundSms({
    method: "POST",
    url: "/api/sms-inbound",
    headers: {
      host: "hspos-phase2-git-integration-wo-004-blessdachild-2816s-projects.vercel.app",
      "x-forwarded-proto": "https",
      "x-twilio-signature": signature,
    },
    body: params,
  }, res);
  assert.equal(res.statusCode, 503);
});

test("verifying an off registration does not send a confirmation text", async () => {
  process.env.HSPOS_API_SECRET = "test-secret";
  process.env.HS_POS_PAID_API_ENABLED = "true";
  process.env.VERCEL_ENV = "preview";
  const redis = memoryRedis();
  globalThis.__hsposRedis = redis;
  const { token, payload } = createSessionToken("test-secret");
  await redis.hset("pending:+15555550123", {
    phoneNumber: "+15555550123",
    sessionId: payload.sid,
    moduleId: "state",
    frequency: "off",
    dayIndex: 0,
    codeHash: hashSecret("test-secret", "123456"),
    expiresAt: Date.now() + 60000,
    attempts: 0,
  });
  let sent = 0;
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => { sent += 1; return { ok: true, json: async () => ({}) }; };
  const res = mockRes();
  await verifyPhone(authedReq(token, { phoneNumber: "+15555550123", code: "123456" }), res);
  globalThis.fetch = originalFetch;
  assert.equal(res.statusCode, 200);
  assert.equal(res.body.smsSent, false);
  assert.equal(sent, 0);
});

test("daily job refuses to run without the cron secret", async () => {
  const previous = process.env.CRON_SECRET;
  process.env.CRON_SECRET = "cron-secret";
  const res = mockRes();
  await dailySms({ headers: {} }, res);
  assert.equal(res.statusCode, 401);
  process.env.CRON_SECRET = previous;
});

import test from "node:test";
import assert from "node:assert/strict";
import {
  createSessionToken,
  originAllowed,
  readSession,
  requireCronSecret,
} from "../api/security.mjs";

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

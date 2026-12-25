import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import {
  validDecisionCounts,
  decisionGatePassed,
  parseDecisionCounts,
  isBlankEvidence,
  isMeaningfulEvidence,
  trimLogText,
  gateLogsComplete,
  gateEvidenceReady,
  parsePhase2State,
  phase3OriginFor,
  phase3HandoffUrl,
  handoffUrlContainsPrivateContent,
} from "../src/hsposLogic.mjs";

const completeLogs = {
  0: "Day 1 fictional practice log.",
  1: "Day 2 fictional practice log.",
  2: "Day 3 fictional practice log.",
  3: "Day 4 fictional practice log.",
  4: "Day 5 fictional practice log.",
  5: "Day 6 fictional full practice rep.",
  6: "Day 7 fictional full practice rep.",
};

test("rejects empty and whitespace-only evidence", () => {
  assert.equal(isBlankEvidence(""), true);
  assert.equal(isBlankEvidence("   \n\t"), true);
  assert.equal(trimLogText("  kept  "), "kept");
  assert.equal(gateLogsComplete({ ...completeLogs, 2: "   " }), false);
});

test("rejects meaningless repeated or tiny evidence and keeps zero-opportunity counts", () => {
  assert.equal(isMeaningfulEvidence("x"), false);
  assert.equal(isMeaningfulEvidence("xxxxxxx"), false);
  assert.equal(isMeaningfulEvidence("Named the delay and waited."), true);
  assert.equal(gateLogsComplete({ ...completeLogs, 0: "x", 1: "x", 2: "x", 3: "x", 4: "x", 5: "x", 6: "x" }), false);
  assert.equal(decisionGatePassed({ seen: 0, acted: 0 }), true);
});

test("corrupt Phase 2 storage is detected instead of treated as empty", () => {
  assert.equal(parsePhase2State("{bad").status, "corrupt");
  assert.equal(parsePhase2State(JSON.stringify({ modules: {} })).status, "ok");
});

test("rejects invalid structured decision counts", () => {
  assert.equal(parseDecisionCounts("", "1"), null);
  assert.equal(parseDecisionCounts("1.5", "1"), null);
  assert.equal(parseDecisionCounts("-1", "0"), null);
  assert.equal(parseDecisionCounts("2", "3"), null);
  assert.equal(validDecisionCounts({ seen: 2, acted: 3 }), false);
});

test("preserves legitimate zero-opportunity and missed-opening counts", () => {
  assert.deepEqual(parseDecisionCounts("0", "0"), { seen: 0, acted: 0 });
  assert.equal(decisionGatePassed({ seen: 0, acted: 0 }), true);
  assert.equal(decisionGatePassed({ seen: 4, acted: 3 }), true);
  assert.equal(decisionGatePassed({ seen: 4, acted: 4 }), true);
});

test("prevents Decision gate bypass when logs or counts are incomplete", () => {
  const checks = { a: true, b: true, c: true, d: true };
  const ready = gateEvidenceReady({
    logs: completeLogs,
    decisionEvidence: { seen: 0, acted: 0 },
    moduleId: "decision",
    evidenceSignature: "Named the delay pattern",
    evidenceAction: "Took one authorized action",
    checks,
  });
  assert.equal(ready.canPass, true);

  const missingCounts = gateEvidenceReady({
    logs: completeLogs,
    decisionEvidence: null,
    moduleId: "decision",
    evidenceSignature: "Named the delay pattern",
    evidenceAction: "Took one authorized action",
    checks,
  });
  assert.equal(missingCounts.canPass, false);

  const quickLogBypass = gateEvidenceReady({
    logs: { ...completeLogs, 6: "[QUICK LOG — No time]\nshort" },
    decisionEvidence: { seen: 1, acted: 1 },
    moduleId: "decision",
    evidenceSignature: "Named the delay pattern",
    evidenceAction: "Took one authorized action",
    checks,
  });
  assert.equal(quickLogBypass.canPass, false);
});

test("maps production and preview origins without mixing them", () => {
  assert.equal(phase3OriginFor("https://hspos-phase2.vercel.app"), "https://hspos-phase3.vercel.app");
  assert.equal(
    phase3OriginFor("https://hspos-phase2-git-integration-wo-004-blessdachild-2816s-projects.vercel.app"),
    "https://hspos-phase3-git-integration-wo-004-blessdachild-2816s-projects.vercel.app"
  );
  assert.equal(
    phase3OriginFor("https://hspos-phase2-git-portfolio-blessdachild-2816s-projects.vercel.app"),
    "https://hspos-phase3-git-portfolio-blessdachild-2816s-projects.vercel.app"
  );
  assert.equal(phase3OriginFor("http://localhost:5173"), null);
  assert.equal(phase3OriginFor("https://hspos-phase3.vercel.app"), null);
  assert.equal(phase3OriginFor("https://hspos-phase2-git-feature-ope-075e73-blessdachild-2816s-projects.vercel.app"), null);
});

test("keyboard focus remains visible on form controls", async () => {
  const source = await readFile(new URL("../src/App.jsx", import.meta.url), "utf8");
  assert.match(source, /textarea:focus-visible/);
  assert.match(source, /outline: 2px solid \$\{C\.gold\} !important/);
});

test("portfolio release hides SMS setup and uses invite-code wording", async () => {
  const source = await readFile(new URL("../src/App.jsx", import.meta.url), "utf8");
  assert.match(source, /PORTFOLIO_RELEASE/);
  assert.match(source, /!PROFESSIONAL && !PORTFOLIO_RELEASE && <ReminderPreferences/);
  assert.match(source, /screen === "phoneSetup" && !PORTFOLIO_RELEASE/);
  assert.match(source, /if \(!phone \|\| PORTFOLIO_RELEASE\) return;/);
  assert.match(source, /Invite code/);
  assert.doesNotMatch(source, /Preview access code/);
});

test("completed dashboard keeps a private Phase 3 transfer path", async () => {
  const source = await readFile(new URL("../src/App.jsx", import.meta.url), "utf8");
  assert.match(source, /Begin Phase 3 — Calibration Lab/);
  assert.match(source, /openPhase3\(primaryModule, setHandoffStatus\)/);
  assert.match(source, /allComplete &&/);
});

test("handoff URL carries context and no private journal content", () => {
  const url = phase3HandoffUrl("https://hspos-phase3.vercel.app", "professional");
  assert.equal(url, "https://hspos-phase3.vercel.app/?handoff=1&context=professional");
  assert.equal(handoffUrlContainsPrivateContent(url), false);
  assert.equal(handoffUrlContainsPrivateContent("https://example.test/?spikeSignature=secret"), true);
});

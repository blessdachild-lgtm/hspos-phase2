// These counts are self-reported, not independent proof of behavior.
export function validDecisionCounts(evidence) {
  return !!evidence && Number.isSafeInteger(evidence.seen) &&
    Number.isSafeInteger(evidence.acted) && evidence.seen >= 0 &&
    evidence.acted >= 0 && evidence.acted <= evidence.seen;
}

export function decisionGatePassed(evidence) {
  // Consistency gate: whole numbers, acted cannot exceed seen.
  // Zero-opportunity days and missed/deferred openings remain valid self-reports.
  return validDecisionCounts(evidence);
}

export function parseDecisionCounts(seen, acted) {
  if (!/^\d+$/.test(String(seen)) || !/^\d+$/.test(String(acted))) return null;
  const evidence = { seen: Number(seen), acted: Number(acted) };
  return validDecisionCounts(evidence) ? evidence : null;
}

export function isBlankEvidence(value) {
  return typeof value !== "string" || value.trim().length === 0;
}

export function trimLogText(value) {
  return typeof value === "string" ? value.trim() : "";
}

export function gateLogsComplete(logs) {
  const complete = [0, 1, 2, 3, 4, 5, 6].every((i) => typeof logs?.[i] === "string" && logs[i].trim());
  const day6 = typeof logs?.[5] === "string" ? logs[5].trim() : "";
  const day7 = typeof logs?.[6] === "string" ? logs[6].trim() : "";
  return complete && !/^\[QUICK LOG/.test(day6) && !/^\[QUICK LOG/.test(day7);
}

export function gateEvidenceReady({ logs, decisionEvidence, moduleId, evidenceSignature, evidenceAction, checks }) {
  const completeLogs = gateLogsComplete(logs);
  const decisionPass = moduleId !== "decision" || decisionGatePassed(decisionEvidence);
  const signatureOk = typeof evidenceSignature === "string" && evidenceSignature.trim().length >= 10;
  const actionOk = typeof evidenceAction === "string" && evidenceAction.trim().length >= 10;
  const checksOk = checks && typeof checks === "object" && Object.values(checks).every(Boolean);
  return {
    completeLogs,
    decisionPass,
    canPass: completeLogs && decisionPass && signatureOk && actionOk && checksOk,
  };
}

export function phase3OriginFor(sourceOrigin) {
  if (sourceOrigin === "https://hspos-phase2.vercel.app") return "https://hspos-phase3.vercel.app";
  if (sourceOrigin === "https://hspos-phase2-git-integration-wo-004-blessdachild-2816s-projects.vercel.app") {
    return "https://hspos-phase3-git-integration-wo-004-blessdachild-2816s-projects.vercel.app";
  }
  return null;
}

export function phase3HandoffUrl(origin, operatingContext) {
  if (!origin) return null;
  const context = operatingContext === "professional" ? "professional" : "social";
  return `${origin}/?handoff=1&context=${context}`;
}

export function handoffUrlContainsPrivateContent(url) {
  if (!url) return false;
  const lowered = String(url).toLowerCase();
  return ["spikesignature", "identityanchor", "overridescript", "signalread", "journal", "qualitative"].some((token) => lowered.includes(token));
}

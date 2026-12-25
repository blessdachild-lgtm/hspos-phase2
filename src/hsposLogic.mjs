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

export function isMeaningfulEvidence(value, minLength = 12) {
  if (typeof value !== "string") return false;
  const trimmed = value.trim();
  if (trimmed.length < minLength) return false;
  const compact = trimmed.replace(/\s+/g, "");
  if (/^(.)\1+$/.test(compact)) return false;
  const words = trimmed.split(/\s+/).filter(Boolean);
  return words.length >= 2 || trimmed.length >= 20;
}

export function trimLogText(value) {
  return typeof value === "string" ? value.trim() : "";
}

export function gateLogsComplete(logs) {
  const complete = [0, 1, 2, 3, 4, 5, 6].every((i) => isMeaningfulEvidence(logs?.[i], 12));
  const day6 = typeof logs?.[5] === "string" ? logs[5].trim() : "";
  const day7 = typeof logs?.[6] === "string" ? logs[6].trim() : "";
  return complete && !/^\[QUICK LOG/.test(day6) && !/^\[QUICK LOG/.test(day7);
}

export function gateEvidenceReady({ logs, decisionEvidence, moduleId, evidenceSignature, evidenceAction, checks }) {
  const completeLogs = gateLogsComplete(logs);
  const decisionPass = moduleId !== "decision" || decisionGatePassed(decisionEvidence);
  const signatureOk = isMeaningfulEvidence(evidenceSignature, 10);
  const actionOk = isMeaningfulEvidence(evidenceAction, 10);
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
  if (sourceOrigin === "https://hspos-phase2-git-portfolio-blessdachild-2816s-projects.vercel.app") {
    return "https://hspos-phase3-git-portfolio-blessdachild-2816s-projects.vercel.app";
  }
  return null;
}

export function phase3HandoffUrl(origin, operatingContext) {
  if (!origin) return null;
  const context = operatingContext === "professional" ? "professional" : "social";
  return `${origin}/?handoff=1&context=${context}`;
}

export function parsePhase2State(raw) {
  if (raw == null || raw === "") return { status: "empty", state: null };
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return { status: "corrupt", state: null };
    }
    return { status: "ok", state: parsed };
  } catch {
    return { status: "corrupt", state: null };
  }
}

export function handoffUrlContainsPrivateContent(url) {
  if (!url) return false;
  const lowered = String(url).toLowerCase();
  return ["spikesignature", "identityanchor", "overridescript", "signalread", "journal", "qualitative"].some((token) => lowered.includes(token));
}

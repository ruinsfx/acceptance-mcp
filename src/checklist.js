// Shared pure logic: acceptance checklist generation + risk scan.
// No Forge imports here so it can be unit-tested with plain node
// and copied into each Forge app's src/ at deploy time.

const VAGUE_WORDS = ["fast", "soon", "etc", "stuff", "somehow", "probably",
  "尽快", "差不多", "等等", "大概", "应该可以"];

// Jira sites differ in whether acceptance criteria live in a custom field.
// Until that field is mapped, honour an explicit section in the description
// so a well-specified issue is not falsely flagged as having no criteria.
function resolveAcceptanceCriteria({ description = "", acceptanceCriteria = "" } = {}) {
  if (acceptanceCriteria.trim()) return acceptanceCriteria;
  const match = description.match(
    /(?:acceptance criteria|验收标准)\s*[:：]\s*([\s\S]+)/i);
  return match ? match[1].trim() : "";
}

export function generateAcceptanceChecklist({ issueKey = "", summary = "",
  description = "", acceptanceCriteria = "" } = {}) {
  acceptanceCriteria = resolveAcceptanceCriteria({ description, acceptanceCriteria });
  const text = `${summary}\n${description}\n${acceptanceCriteria}`;
  const known = [];
  const asked = [];
  if (issueKey) known.push(`Issue: ${issueKey}`);
  if (summary) known.push(`Summary: ${summary}`);
  if (!description.trim()) asked.push("Description is empty — what is the actual scope?");
  if (!acceptanceCriteria.trim())
    asked.push("No acceptance criteria stated — what does 'done' look like, measurably?");

  const checks = [
    { id: "scope", check: "Delivered scope matches the issue summary, nothing silently dropped or added",
      evidence: "Diff / PR link mapped line-by-line to the summary" },
    { id: "criteria", check: "Every acceptance criterion is verified one by one, not sampled",
      evidence: "Per-criterion pass/fail note with the observed result" },
    { id: "regression", check: "Existing behaviour covered by tests still passes",
      evidence: "Test run output (command + result), not a verbal claim" },
    { id: "edge", check: "Edge cases named in the description are exercised",
      evidence: "Reproduction steps or screenshots for each edge case" },
    { id: "rollback", check: "A rollback / disable path exists if this misbehaves in production",
      evidence: "Named flag, revert commit, or runbook step" },
    { id: "independent", check: "Someone other than the implementer re-verified the result",
      evidence: "Reviewer name + what they independently checked" },
  ];
  if (/api|endpoint|接口/i.test(text))
    checks.push({ id: "contract", check: "API contract (request/response shape, errors) matches what consumers expect",
      evidence: "Example request + real response captured from the running system" });
  if (/migrat|schema|database|数据库|迁移/i.test(text))
    checks.push({ id: "data", check: "Data migration is reversible and row counts reconcile before/after",
      evidence: "Before/after counts + rollback script output" });
  if (/ui|page|screen|页面|界面/i.test(text))
    checks.push({ id: "visual", check: "UI verified in the real rendered page, not just in code",
      evidence: "Screenshot from the actual site at desktop + mobile widths" });

  return { issueKey, known, asked, checks,
    verdictRule: "Done = every check has attached evidence. A check without evidence is not done, it is a claim." };
}

export function riskScan({ summary = "", description = "",
  acceptanceCriteria = "" } = {}) {
  acceptanceCriteria = resolveAcceptanceCriteria({ description, acceptanceCriteria });
  const text = `${summary}\n${description}\n${acceptanceCriteria}`;
  const risks = [];
  if (!acceptanceCriteria.trim())
    risks.push({ level: "high", risk: "No acceptance criteria — 'done' is undefined and will be argued later" });
  if (description.trim().length < 40)
    risks.push({ level: "medium", risk: "Description under 40 chars — scope is probably under-specified" });
  for (const w of VAGUE_WORDS)
    if (text.toLowerCase().includes(w))
      risks.push({ level: "medium", risk: `Vague wording detected: "${w}" — replace with a number or a date` });
  if (!/\d/.test(text))
    risks.push({ level: "low", risk: "No numbers anywhere — no measurable target, limit, or deadline" });
  if (/urgent|asap|紧急|加急/i.test(text))
    risks.push({ level: "medium", risk: "Urgency claimed — check what gets skipped under time pressure (tests? review?)" });
  return { riskCount: risks.length, risks,
    verdict: risks.some(r => r.level === "high") ? "Fix high risks before starting"
      : risks.length ? "Proceed, but pin down the flagged items first" : "No obvious risks" };
}

export function renderChecklistMarkdown(c) {
  const lines = [`# Acceptance checklist${c.issueKey ? " — " + c.issueKey : ""}`, "",
    "## Known", ...c.known.map(k => `- ${k}`), "",
    "## Still to confirm", ...(c.asked.length ? c.asked.map(a => `- ${a}`) : ["- (nothing)"]), "",
    "## Checks (each needs evidence)"];
  for (const ch of c.checks)
    lines.push(`- [ ] **${ch.id}**: ${ch.check}`, `  - Evidence required: ${ch.evidence}`);
  lines.push("", `> ${c.verdictRule}`);
  return lines.join("\n");
}

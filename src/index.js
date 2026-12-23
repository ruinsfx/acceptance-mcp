import api, { route } from "@forge/api";
import { generateAcceptanceChecklist, riskScan, renderChecklistMarkdown }
  from "./checklist.js";

// ADF (Atlassian Document Format) -> plain text, best-effort.
function adfToText(node) {
  if (!node) return "";
  if (typeof node === "string") return node;
  let out = node.text || "";
  for (const child of node.content || []) out += adfToText(child) + " ";
  return out;
}

async function fetchIssue(issueKey) {
  const res = await api.asUser().requestJira(
    route`/rest/api/3/issue/${issueKey}?fields=summary,description`);
  if (!res.ok) throw new Error(`Jira returned ${res.status} for ${issueKey}`);
  const data = await res.json();
  return {
    issueKey,
    summary: data.fields?.summary || "",
    description: adfToText(data.fields?.description).trim(),
    acceptanceCriteria: "", // TODO: map custom field once site field id is known
  };
}

export async function generateChecklist(payload) {
  const issue = await fetchIssue(payload.issueKey);
  const checklist = generateAcceptanceChecklist(issue);
  return { ...checklist, markdown: renderChecklistMarkdown(checklist) };
}

export async function riskScanTool(payload) {
  const issue = await fetchIssue(payload.issueKey);
  return { issueKey: payload.issueKey, ...riskScan(issue) };
}

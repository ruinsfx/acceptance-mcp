# Acceptance MCP

Acceptance checks as MCP tools, so an agent has to prove "done" instead of
just claiming it.

Acceptance MCP is an Atlassian Forge app that exposes two tools through
Rovo MCP (`rovo:mcp`). Given a Jira issue key, the tools read the issue and
return a deterministic, evidence-based acceptance checklist and a delivery
risk scan. The core logic is plain JavaScript with no model calls: same
issue in, same checklist out.

The idea behind it is simple, and it is the same one explored in the
HackerNoon article "An AI Trading Agent Said 'Done.' What Evidence Should
We Accept?": a summary that says "done" is a claim, not evidence. What
counts is the checkable record behind it — what was approved, what actually
happened, and who verified it independently. This repo applies that rule to
Jira work items. It does not trade, place orders, or verify trading
execution; it checks whether a work item defines "done" measurably and
lists the evidence each acceptance check requires.

## Tools

### `generate_acceptance_checklist`

Manifest action key: `generate-acceptance-checklist`.
Input: `issueKey` (string, required), for example `KAN-1`.

Returns:

- `known` — facts taken from the issue (key, summary).
- `asked` — unconfirmed questions, for example an empty description or
  missing acceptance criteria.
- `checks` — per-check items, each with the evidence required to pass it:
  scope, criteria, regression, edge cases, rollback, and independent
  re-verification. Extra checks are added when the issue mentions an API,
  a data migration, or a UI.
- `verdictRule` — "Done = every check has attached evidence. A check
  without evidence is not done, it is a claim."
- `markdown` — the same checklist rendered as Markdown.

### `risk_scan`

Manifest action key: `risk-scan`.
Input: `issueKey` (string, required).

Scans the issue summary, description, and acceptance criteria for delivery
risks and returns a risk list with levels plus a verdict:

- No acceptance criteria stated (high).
- Description under 40 characters (medium).
- Vague wording such as "fast", "soon", or "probably" (medium).
- No numbers anywhere — no measurable target, limit, or deadline (low).
- Claimed urgency such as "urgent" or "ASAP" (medium).

Acceptance criteria are read from an explicit "Acceptance criteria:" (or
"验收标准：") section in the description when no dedicated field is mapped.

## How it works

```
src/checklist.js   Pure logic: checklist generation, risk scan, Markdown
                   rendering. No Forge imports, unit-testable with node.
src/index.js       Forge handlers. Reads the issue via @forge/api
                   (api.asUser().requestJira), converts the ADF
                   description to plain text, calls the pure logic.
manifest.yml       Forge manifest: rovo:mcp module, two GET actions,
                   read:jira-work scope, nodejs24.x runtime.
```

Both actions are read-only (`GET`) and the only permission requested is
`read:jira-work`.

## Install and deploy

Prerequisites: Node 22.23.4+ or 24.22.1+ LTS, an Atlassian site with Rovo
activated, and the Forge CLI (`npm install -g @forge/cli`, version 13.3.0
or newer for `rovo:mcp`).

```bash
forge login
forge create --template blank   # creates the app and writes a real app.id
```

`manifest.yml` in this repo ships with a placeholder:

```yaml
app:
  id: <your app id>
```

Replace `<your app id>` with the app id that `forge create` generated for
your own app (or copy these files into the app directory `forge create`
made). No real app id, token, or site address is included in this repo.

Then:

```bash
npm install
forge deploy
forge install   # choose Jira and your site
```

Note: from 2027-01-05, `rovo:mcp` apps must also define `app.rovo`
metadata per Atlassian's docs; add it before deploying after that date.

## Known limitations

- Acceptance criteria in a Jira custom field are not mapped yet
  (`acceptanceCriteria` is empty in `src/index.js`); criteria written in an
  "Acceptance criteria:" section of the description are picked up instead.
- The risk scan is keyword- and length-based. It flags under-specified
  issues; it does not judge whether the work itself is correct.
- Tool output is returned as structured data plus Markdown; how Rovo
  renders it depends on the client.

## License

MIT. See [LICENSE](LICENSE).

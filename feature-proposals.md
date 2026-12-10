# Feature proposals

ZbxWizz is already a solid spreadsheet workbench for Zabbix API ETL (import → transform → pull → push). These proposals focus on **scale safety**, **audit**, and **guided campaigns without hiding the API**.

Cosmetic menu/modal rework and monitoring dashboards are intentionally deprioritized — they dilute the niche or add little value before the higher-impact features below.

---

## Implemented fixes

Reliability items delivered in the app:

1. Correct success/fail classification on Push (and Pull) via `ZBXApi.interpret_response` — empty arrays / empty `*ids` lists are failures, not success
2. Cancel in-flight bulk requests (AbortController + Cancel on the progress overlay)
3. Preview request **and** response for Import and Pull (“Test API response”)
4. Filter by last request status (errors / successful) plus selected/unselected and remove-all-filters
5. Validate API connectivity before Import / Pull / Push (`ensure_zbx_ready` / `validate_connection`)

---

## Proposed features

### 1. Dry-run / diff before Push

Pull on the selection, then compare field-by-field what is in Zabbix vs what will be sent. Show a table of **will change / no-op / conflict**.

**Why:** On large reorgs, today’s JSON preview does not show real impact. Diff is the difference between “I hope this is fine” and “I know what changes”.

### 2. Campaign snapshot + rollback

Before Push: snapshot the sheet (or only selected rows). After a partial failure: rebuild an undo sheet with inverse `update`/`create` where possible.

**Why:** The biggest risk is a half-applied campaign. Undo is more valuable than any new chart.

### 3. Local run log / audit trail

History of when, which method, ok/fail counts, sample params, CSV export for change tickets. No cloud — IndexedDB and/or a file.

**Why:** Ops needs evidence for CAB/change management; today only row colors remain.

### 4. Recipes (campaign presets, not wizards)

Ready-made packs: “tag hosts from CSV”, “disable by name pattern”, “create groups + assign”, “cleanup unused items”. Pre-fill Import + Transform + Push templates; the user still edits the JSON.

**Why:** Lowers the barrier for non-scripters **without** abandoning the workbench model. Aligns with the blog wishlist (“presets”).

### 5. Multi-connection + compare environments

Two or more profiles (prod / stage / lab). Import from A and B into sheets, then diff on a key (`host`, `key_`, `name`).

**Why:** Migrations and “what is missing in stage” are daily use cases; a single token limits the product.

### 6. Dependency-aware Push order

Detect common dependencies (group → host → template link → item/trigger) and order or block Push if parents are missing.

**Why:** Bulk “object does not exist” / “cannot link” failures are the most expensive in time.

### 7. Conflict / existence check before create

Before `*.create`: `*.get` on unique identifiers → mark **already exists → skip / switch to update**.

**Why:** Re-running a campaign is normal; blind create causes errors and duplicates.

### 8. Adaptive concurrency + soft rate limit

Start Hybrid, reduce parallelism on timeout/502/“too many”, retry transient errors with backoff.

**Why:** Parallel against the Zabbix API at scale is a double-edged sword; concurrency is currently static.

### 9. Configurable safety gates

Limits such as: max rows per Push, require typed confirm for delete, “do not Push to host groups X without confirm”, “Pull must be fresher than N minutes”.

**Why:** One wrong click on thousands of hosts is the origin-story scenario — explicit brakes matter.

### 10. Export campaign as a replayable script

From sheet + template → generate Python/`curl` (or similar) for the same requests.

**Why:** Keeps ZbxWizz interactive, but hands the result to audit/CI/colleagues without pretending to be an unattended runner.

### 11. Schema hints per resource/method (Zabbix-version aware)

Autocomplete / typical fields for `host.update`, `usermacro.*`, etc., plus warnings on deprecated params per version.

**Why:** `planned.md` already asks for contextual Push; the next useful step is less trial-and-error against the API docs.

### 12. Preprocessing pipeline for Import and Pull

(Also listed in `planned.md` — worth elevating as a product feature.) Reusable steps: flatten nested JSON, explode arrays (interfaces/tags), normalize macros, drop columns.

**Why:** Most real time is spent cleaning API responses before transform.

---

## Deprioritize for now

- Monitoring dashboards (out of niche)
- Plugin system / other monitoring tools (high complexity, unclear ROI until Zabbix workflows are saturated)
- Cosmetic menu/modal remake before dry-run and rollback

---

## Suggested attack order

| Priority | Feature | Impact |
|----------|---------|--------|
| P1 | Diff/dry-run + snapshot/rollback | Safety at scale |
| P1 | Local run log | Audit / enterprise adoption |
| P2 | Recipes + conflict check + dependency order | Campaign speed |
| P2 | Multi-connection compare | Migrations |
| P3 | Adaptive concurrency + safety gates + script export | Maturity |
| P3 | Schema hints + Import/Pull preprocessing | Usability |

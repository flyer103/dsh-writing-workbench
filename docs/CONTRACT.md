# Writing Workbench v1 contract

Tested target: DSH `0.3.0-rc.4`. This document describes what is implemented in v0.1, not future plans. Interaction intent lives in `DESIGN.md`.

## Workbench root

`root` comes from the plugin config; an empty/missing value uses:

```text
~/git/src/github.com/flyer103/writing
```

`~` and `~/…` expand to the current user's home. Other relative values resolve against the Host process working directory. The root is created lazily on the first mutation.

`state.json` is the only structured state file:

```json
{
  "schema": 1,
  "revision": 1,
  "updatedAt": "2026-12-20T05:12:10.855Z",
  "projects": [],
  "rules": [],
  "candidates": [],
  "history": []
}
```

Writes are serialized per `WorkbenchStore` instance and atomic (temp file + rename). A malformed state file is rejected with `state-invalid` rather than replaced. A project directory is `projects/<project-id>/`. Project ids match `[a-z0-9][a-z0-9-]{0,63}` and are never accepted from user-supplied paths.

### Project record

```json
{
  "id": "harness",
  "title": "Harness 的上下文压缩",
  "description": "…",
  "stage": "brief",
  "nextAction": "完成立项：读者、目标、一句话结论",
  "createdAt": "…",
  "updatedAt": "…"
}
```

Stages: `brief`, `research`, `outline`, `draft`, `review`, `revise`, `wechat`, `done`.

`overview()` adds an `artifacts` object for each project with booleans for `brief`, `sources`, `outline`, `article`, `reviews`, `wechat`. Those booleans are derived by checking for `BRIEF.md`, `sources/`, `OUTLINE.md`, `article.md`, `reviews/`, and `publish/wechat/`. Article text is never copied into `state.json`.

### Rule record

```json
{
  "id": "rule-…",
  "text": "每节开头先给一句核心判断。",
  "category": "writing",
  "scope": "workbench",
  "projectId": null,
  "createdAt": "…",
  "fromCandidate": "cand-…",
  "rationale": "…",
  "evidence": "…"
}
```

`category`: `writing`, `review`, `workflow`, `template`.
`scope`: `workbench` (shared across projects) or `project`. A project rule has a non-null `projectId`; the UI shows it as an exception. There is no in-place rule edit yet; changes are made by revoking a rule and adding a new one. History preserves the revoked record.

### Candidate record

```json
{
  "id": "cand-…",
  "text": "…",
  "category": "writing",
  "scope": "workbench",
  "projectId": null,
  "rationale": "…",
  "evidence": "…",
  "createdAt": "…"
}
```

Pending candidates live only in `candidates`. They do not affect writing until confirmed. Confirming creates the rule, removes the candidate, and appends a history event. Rejecting removes the candidate and appends a history event. Duplicate rule text for the same scope/project is rejected on proposal and confirmation.

## HTTP routes

Both routes are same-origin and require no extra client auth beyond the DSH web server's normal admission. Handlers return JSON and set `cache-control: no-store`.

### `GET /writing-workbench/api/state`

Returns `{ "ok": true, "state": overview }`.

`overview` has: `root`, `schema`, `revision`, `updatedAt`, `projects` (with `artifacts`), `rules`, `candidates`, `history` (last 80 entries).

### `POST /writing-workbench/api/action`

Body is a JSON object with `action` plus action fields. A successful response is `{ "ok": true, "state": overview, ...result }`.

Actions accepted by the HTTP endpoint and the `writing_workbench` tool:

| action | fields | effect |
|---|---|---|
| `state` | — | read-only; returns the overview |
| `create-project` | `title`, optional `description` | create folder and project at stage `brief` |
| `set-stage` | `projectId`, `stage`, optional `nextAction` | change lifecycle state and append history |
| `propose-rule` | `text`, optional `category`, `scope`, `projectId`, `rationale`, `evidence` | add a pending candidate; no rule is created |
| `confirm-rule` | `candidateId`, optional `scope` | promote a candidate to a rule; default keeps candidate scope |
| `reject-rule` | `candidateId` | remove a pending candidate and append history |
| `revoke-rule` | `ruleId` | remove an active rule and keep its record in history |
| `prepare-wechat` | `projectId`, optional `title`, `digest`, `author`, `cover`, `source` | create the WeChat handoff scaffold under `publish/wechat/` and set the stage to `wechat` |

The client uses only `create-project`, `confirm-rule`, `reject-rule`, and `revoke-rule`. The skill uses the model tool for all actions.

Errors use `{ "ok": false, "code": "<code>", "message": "…" }`. Current codes include `invalid-input`, `invalid-project-id`, `project-not-found`, `rule-not-found`, `candidate-not-found`, `duplicate-rule`, `duplicate-candidate`, `unknown-action`, `state-invalid`, `invalid-json`, `payload-too-large`. A non-GET/POST method returns 405.

No other route is registered.

## Model-facing surface

### Skill `writing-workbench`

Registered globally through `ctx.skills.register` while the Host plugin is alive. Its body is `lib/skill.md`. It contains the lifecycle, the editing contract, the user's baseline editorial rules, the review → candidate rule process, and the WeChat handoff rules. Before editing a project, the skill calls `writing_workbench` with `action: "state"`.

### Tool `writing_workbench`

Registered through `ctx.tools.register` when a tools service is present. Parameters are a plain JSON Schema: `action` is required and has the same enum as above. Successful output is a JSON object, rendered as pretty-printed text:

- `state` → `{ "state": overview }`
- create / stage → also `project`
- propose → also `candidate`
- confirm → also `rule`
- reject → also `candidate`
- revoke → also `rule`
- prepare-wechat → also `project`, `pack` (paths, articleCreated/metaCreated, image counts and missing images)

The `prepare-wechat` action:
- requires `article.md`; missing article returns `article-not-found`;
- creates `publish/wechat/article.md` from the current source with relative image paths rewritten for the pack folder, but never overwrites an existing adapted article;
- creates `meta.json` only when missing (title defaults to the project title; other fields are empty or supplied);
- refreshes generated `images.json` and `handoff.md`, including missing image counts and md.doocs.org steps;
- sets the project stage to `wechat` and a concrete next action; the source article is never changed.

### Tool `writing_audit`

Registered through `ctx.tools.register` alongside `writing_workbench`. Parameters: required `path` string. It resolves the path against the Host process working directory, reads up to 4 MiB, and returns JSON metrics. Fenced code is excluded from prose counts. Reading time counts the text before a level-2 `参考` / `参考资料` / `延伸阅读` / `References` / `Bibliography` section, with Markdown link destinations and image alt text removed.

The result includes `cjkCharacters`, `latinWords`, `readingMinutes.conservative` (450 CJK/min + 200 English words/min), `readingMinutes.fast` (500 + 250), headings, `semicolons`, `multiColonLines`, `fullwidthParentheses`, `emDashes`, `duplicateSentences`, `images`, `missingImages` and `imageCount`. It is evidence for a review, not a quality score and not a gate.

## Client registration

The Client module (`lib/client.js`) loads through `window.__ModuleLoader__` with id `@flyer103/dsh-writing-workbench` and returns its `module.exports`.

- `main` (key `writing-workbench`) → `WorkbenchPage`
- `sidebar.panellist` (id `writing-workbench`, order 40) → `WorkbenchIcon`
- `locale` namespace `writing-workbench`, dictionaries `zh` and `en`
- `inject` = `['slots', 'locale']`

The page reads `/writing-workbench/api/state` on mount and uses `/writing-workbench/api/action` for its buttons. The three project conversation actions inject `onStartSession(prompt)` through the slot's `inject` callback. It calls `ctx.get('uiWorkspace').startSession(undefined, { prompt })`; the UI itself does not write article files.

## Verification boundary

- Host/store/client unit tests are in `tests/`.
- Installed verification: DSH `0.3.0-rc.4`, desktop profile. The left-sidebar entry, empty workbench page, new-project form, and created project page were observed in the running app.
- Observed after installation: the **Continue writing** button opens a new DSH session and pre-fills the composer with the intended prompt. The prompt is not auto-sent.
- Observed after pressing Send: the skill loaded, called `writing_workbench` state, read the pending candidate without confirming it, wrote a `BRIEF.md` draft, set the project next action, and stopped at the brief confirmation gate. The stage stayed `brief`.
- Disposable-project verification: a sample article was reviewed through the Review button. The skill wrote a review report, did not change `article.md`, proposed three candidates, left the existing candidate untouched, and stopped for the user's selection. One candidate was confirmed through the Evolution UI (rule appeared in Rules), then revoked through the Rules UI. `prepare-wechat` was called on the same fixture and produced `article.md`, `meta.json`, `images.json` and `handoff.md`; the fixture directory was removed and the pre-test state file restored.
- md.doocs.org check: the full article was imported in headless Chrome via File → Import → Markdown → Web URL from a local HTTP server. The preview rendered headings, tables, code blocks and four images (all `naturalWidth` > 0) with no console errors. This used absolute local image URLs; the relative-image upload flow and an actual published WeChat draft were not verified by this run. Screenshot: `docs/verification/md-doocs-import.png`.
- Not yet verified: intended relative-image upload behavior in md.doocs.org and a real published WeChat draft; the user's own answers to the BRIEF confirmation questions.

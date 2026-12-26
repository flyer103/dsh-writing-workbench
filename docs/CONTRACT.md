# Writing Workbench v1 contract

Tested target: DSH `0.4.0-alpha.1`. This document describes the implemented contract, not future plans. Interaction intent lives in `DESIGN.md`.

## Workbench root

`root` comes from the plugin config; an empty/missing value uses:

```text
~/writing-workbench
```

`~` and `~/…` expand to the current user's home. Other relative values resolve against the Host process working directory. The root is created lazily on the first mutation.

### Legacy default adoption

Earlier versions used `~/git/src/github.com/flyer103/writing`. When the plugin activates without an explicit `root`, `~/writing-workbench` does not exist, and the legacy directory has a `state.json`, `startupRoot()` moves the whole legacy directory to `~/writing-workbench` once, including `projects/` and `.trash/`. If the move fails, the plugin keeps using the legacy directory so the data stays visible. An explicit `root`, or an existing `~/writing-workbench`, disables adoption.

### Changing the root from the workbench

`POST /writing-workbench/api/settings` accepts `{ "root": "…" }`. A whitespace-only `root` clears the override and returns to the default. The resolved path must not be an existing non-directory, and an existing `state.json` must validate. When the resolved path equals the current root the call is a no-op.

Otherwise the Host persists the complete plugin config with the new `root` through `configEditor.edit(ctx.fiber.entry, …)`, preserving other config fields. Saving an ordinary field restarts the plugin, so the Store reopens at the new root. Without a usable `configEditor` or plugin entry the call returns `config-unavailable`. The response is `{ "ok": true, "root": "<resolved>", "changed": boolean }`. Changing the folder only switches where the workbench reads; files in the previous folder are not moved. The UI reads `overview().root` and `overview().defaultRoot` to show the current and default folders. Picking a folder uses DSH's directory-picker backends: the browse backend through `uiWorkspace.listDirectory()` (an in-app folder browser), or the native OS chooser through `uiWorkspace.pickDirectory()` when the browse backend is unavailable. Both paths return absolute host paths; the client does not join path separators itself.

`state.json` is the only structured state file:

```json
{
  "schema": 1,
  "revision": 1,
  "updatedAt": "2026-12-20T05:12:10.855Z",
  "projects": [],
  "rules": [],
  "candidates": [],
  "history": [],
  "extractionDrafts": [],
  "library": {
    "sources": [],
    "materials": [],
    "links": [],
    "styleCards": [],
    "voiceSamples": []
  }
}
```

Writes are serialized per `WorkbenchStore` instance and atomic (temp file + rename). A malformed state file is rejected with `state-invalid` rather than replaced. A project directory is `projects/<project-id>/`. Project ids match `[a-z0-9][a-z0-9-]{0,63}` and are never accepted from user-supplied paths. State files from 0.4.1 and earlier that lack `library` are read with an empty library; state files from 0.6.0 and earlier that lack `extractionDrafts` are read with an empty drafts array; the next mutation persists the normalized arrays.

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

Optional `archivedAt` (ISO timestamp) marks a project as archived. Archived projects stay in `state.json` and in `overview().projects` with that field; active projects omit it. Deleted projects are kept in `state.json` as tombstones with `deletedAt`; `overview()` omits tombstones, and project ids are never reused, including after delete. Live-project actions reject tombstones with `project-not-found`.

The optional fields `reviewApprovedAt` and `reviewApprovedHash` record the author's approval of a reviewed article. `overview()` adds a computed `review` object to each live project (in both the full and project-scoped views):

- `status`: `unavailable` (no `article.md`), `unreviewed` (article exists, no Markdown report in `reviews/`), `approved` (`reviewApprovedHash` matches the current `article.md` SHA-256 and no newer report exists after approval), `needs-re-review` (the article is newer than the latest report or its hash differs from the approved hash), or `awaiting-confirmation` (a report covers the current article and it is not approved).
- `rounds`: number of `.md` files in `reviews/`.
- `latestReport`: project-relative path of the newest report (by mtime), or `null`.
- `reviewedAt`, `approvedAt`, `articleUpdatedAt`: ISO timestamps or `null`.

The review → revise loop repeats until the author approves. Any edit to `article.md`, including a manual or request-driven revision outside a review round, changes the hash or mtime so a prior approval is no longer `approved`; it becomes `needs-re-review` instead.

### Library records

`state.library` holds the workbench-level material and style reference library. Article and project research files remain ordinary Markdown outside `state.json`; the library stores bounded source/material/style text, not article drafts.

- **Source**: `id`, `title`, `author`, `url`, `kind`, `note`, `projectIds`, `createdAt`, `updatedAt`. `kind` is one of `article`, `official`, `paper`, `book`, `data`, `interview`, `other`. A source can be pinned directly to projects; it does not need a material first. A legacy source record without `projectIds` is read with `projectIds: []`.
- **Material**: `id`, `title`, `form`, `body`, `sourceId`, `locator`, `note`, `confidence`, `status`, `tags`, `projectIds`, `createdAt`, `updatedAt`.
  - `form` is the concept form: `fact`, `quote`, `data`, `example`, `counterexample`, `definition`, `question`, `idea`, `experience`.
  - `confidence`: `verified`, `supported`, `single-source`, `unverified`, `disputed`.
  - `status`: `inbox`, `processed`, `used`, `archived`.
  - `sourceId` is empty or names an existing source. `tags` and `projectIds` are string arrays. Each project id in `projectIds` represents an explicit pin.
- **Link**: `id`, `fromMaterialId`, `toMaterialId`, `kind`, `note`, `createdAt`. `kind`: `supports`, `contradicts`, `qualifies`, `example-of`, `defines`, `causes`, `part-of`, `related`, `responds-to`. Direction is significant. A link must name two existing materials, cannot be a self-link, and must not duplicate the same `from`/`to`/`kind` triple.
- **Style card**: `id`, `title`, `dimension`, `context`, `effect`, `excerpt`, `sourceTitle`, `sourceUrl`, `sourceLocator`, `annotation`, `move`, `avoid`, `whenNotToUse`, `beforeText`, `afterText`, `tags`, `projectIds`, `createdAt`, `updatedAt`. `dimension`: `structure`, `paragraph`, `sentence`, `tone`, `evidence`, `rhythm`, `other`. `sourceLocator` is optional; legacy cards without it are read as empty.
- **Voice sample**: `id`, `title`, `excerpt`, `note`, `register`, `sourceTitle`, `sourceUrl`, `sourceLocator`, `tags`, `projectIds`, `createdAt`, `updatedAt`. `register` is one of `conversational`, `reflective`, `explaining`, `argumentative`, `narrative`, `other` and defaults to `other`; legacy samples without it are read as `other`. The three source fields are optional for manual samples; legacy samples without them are read as empty.

`projectIds` on a source are direct pins. The visible sources of a project are the union of directly pinned sources and sources referenced by that project's pinned materials; this union applies both to project-scoped `state` and to the project's `Open in Library` view.

Save actions accept an optional `id` to update an existing record; omitted fields retain their current values. Creating records needs a title, and voice samples also need an excerpt. Tags are trimmed and deduplicated. The server creates the ids (`src-…`, `mat-…`, `link-…`, `style-…`, `voice-…`); callers never choose record ids.

Deleting a material removes every link that touches it. Deleting a source clears `sourceId` on affected materials while keeping the materials. Deleting a project removes its id from every source/material/style-card/voice-sample `projectIds`; the records themselves remain for reuse. `pin-library-item` and the `projectId` fields on save actions require a live, non-archived project.

### Extraction drafts

`state.extractionDrafts` is the intake for AI-assisted extraction from documents. Drafts are either project-scoped or workbench-level (`projectId: null`). Drafts are not `library` records: while pending they do not appear in the full Library, project-scoped `state.library`, review queue, concept map, style references, project pages or search. They are returned in `state.extractionDrafts`: full `overview()` returns all drafts, project-scoped `state` returns only that project's drafts (never workbench-level drafts), and the model tool's unscoped `state` returns `extractionDrafts: []`. Workbench-level drafts are reviewed only in the full Workbench UI, typically under an all-projects view.

A draft is `{ id, projectId, recordType, payload, createdAt, updatedAt }`. `projectId` is either a project id or `null` for a workbench-level draft. `recordType` is one of `source`, `material`, `link`, `styleCard`, `voiceSample`. Only pending drafts are stored; accepting or rejecting removes them. There is a limit of 100 pending drafts per project scope and 100 workbench-level drafts. `payload` is type-specific:

- **source**: `title` (required), optional `author`, `url`, `kind`, `note`, with the same kinds/defaults as a Source. A source draft is the proposed provenance document for extracted materials.
- **material**: required `title`, `body` and `locator`; `form` and `tags` use the Material vocabulary; optional `note`; exactly one of `sourceId` or `sourceDraftId`. `sourceDraftId` must name a pending source draft in the same scope (same project, or workbench-level). A project draft's existing `sourceId` must be visible to that project; a workbench-level draft's existing `sourceId` must have no project pins. `status` is always `inbox` and `confidence` always `unverified`; those fields cannot be set by the model.
- **link**: optional `note`; `linkKind` (or alias `kind`) in the Link vocabulary, default `related`; exactly one of `fromMaterialId` or `fromDraftId`, and exactly one of `toMaterialId` or `toDraftId`. Self-links are rejected. Draft endpoints must be pending material drafts in the same scope. For project drafts, existing endpoints must be pinned to the project; for workbench-level drafts, existing endpoints must have no project pins. Project and workbench-level drafts cannot reference each other; a project draft cannot link records outside its context, and a global draft cannot pull in project-pinned records.
- **styleCard**: required `title`, `excerpt`, `sourceTitle` and `sourceLocator`; optional `dimension`, `context`, `effect`, `sourceUrl`, `annotation`, `move`, `avoid`, `whenNotToUse`, `beforeText`, `afterText`, `tags`. `excerpt` is meant to be an exact quote; storage validates presence and length, while the extraction skill requires verbatim excerpts and real before/after pairs only. A `sourceUrl` is optional; a local/history document may have only a title and locator.
- **voiceSample**: required `title`, `excerpt`, `sourceTitle` and `sourceLocator`; optional `note`, `register` (one of the Voice register values, default `other`), `sourceUrl`, `tags`. Voice samples are only for the author's own writing. The extracted voice sample persists `register`, `sourceTitle`, `sourceUrl` and `sourceLocator` on the final record; a legacy voice sample with no source fields remains valid and displays as having no provenance.

`saveExtractionDraft(input, options)` accepts a live, non-archived `projectId` for a project draft, or `projectId` omitted/null for a workbench-level draft. The model tool follows the same rule: `save-extraction-draft` with no `projectId` creates or updates a workbench-level draft; a project-scoped draft requires `projectId`. Creating a draft requires `recordType`; updating uses `draftId` and only accepts a draft in the same scope, retaining its record type. A project draft or a workbench-level draft gets the same field validation; a project's archived state blocks only its own project drafts. The merged payload is validated with the same field bounds as the formal records. `saveExtractionDraft` returns the draft; it never creates a library record.

`acceptExtractionDraft({ draftId })` is HTTP/UI-only. It resolves dependencies recursively and atomically inside one state mutation: accepting a material with `sourceDraftId` first accepts that source draft and rewrites the material draft's reference to the created `sourceId`; accepting a link with draft endpoints first accepts those material drafts (and their source dependencies) and rewrites the link draft to the new material ids. Each created Source/Material/Link/StyleCard/VoiceSample is pinned to the draft's project; for a workbench-level draft, created records have `projectIds: []` and stay unpinned. Accepted materials are `status: inbox`, `confidence: unverified`; Source and Material provenance is the created Source id and locator. Workbench-level acceptance requires existing source/material endpoints to remain unpinned at acceptance; project acceptance revalidates source visibility and pinned material endpoints. The accepted draft ids yield `{ recordType, record }` entries in `created`; the root result returns the accepted record. A duplicate accept fails with `draft-not-found`. Rejecting is also not available to the model.

`rejectExtractionDraft({ draftId })` is HTTP/UI-only and deletes the draft plus every pending draft that depends on it in the same scope (source → material → link cascade). Deleting a source removes pending material drafts that reference it (and their dependent link drafts); deleting a material removes pending link drafts that use it. Scope ids are checked on every read/update/accept/reject: a draft from another project/scope returns `draft-not-found`; archived projects return `project-archived` for their drafts, while workbench-level drafts remain editable. Deleting a project removes its drafts. `save-extraction-draft` is the only draft action exposed to the model tool; it may create or update a pending draft in either scope, never accept/reject one. The model tool still exposes the ordinary formal Library save actions for author-requested writing work; the extraction prompt and skill tell the model to use drafts only for extraction, which is a skill-level instruction rather than a separate sandbox mode. Draft operations are bounded by existing text limits and do not store full source documents.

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

All routes are same-origin and require no extra client auth beyond the DSH web server's normal admission. Handlers return JSON and set `cache-control: no-store`.

### `GET /writing-workbench/api/state`

Returns `{ "ok": true, "state": overview }`.

`overview` has: `root`, `defaultRoot`, `schema`, `revision`, `updatedAt`, `projects` (with `artifacts`), `rules`, `candidates`, `history` (last 80 entries).

### `POST /writing-workbench/api/action`

Body is a JSON object with `action` plus action fields. A successful response is `{ "ok": true, "state": overview, ...result }`.

Actions accepted by the HTTP endpoint (and, except for `delete-project`, `approve-review`, `pin-library-item`, `delete-source`, `delete-material`, `delete-link`, `delete-style-card`, and `delete-voice-sample`, by the `writing_workbench` tool):

| action | fields | effect |
|---|---|---|
| `state` | optional `projectId` | read-only; returns the full overview, or only the scoped project view when `projectId` is given |
| `create-project` | `title`, optional `description` | create folder and project at stage `brief` |
| `archive-project` | `projectId` | set `archivedAt`; repeating it is a no-op; append `project-archived` history |
| `unarchive-project` | `projectId` | clear `archivedAt`; repeating it is a no-op; append `project-unarchived` history |
| `delete-project` | `projectId` | HTTP only; requires an archived project; move the folder to `<root>/.trash/<projectId>-<timestamp>/`; tombstone the record; remove project-scoped rules and candidates; append a `project-deleted` snapshot |
| `approve-review` | `projectId` | HTTP only; requires an unarchived project whose `review.status` is `awaiting-confirmation`; stores `reviewApprovedAt`/`reviewApprovedHash`, sets the next action to the approved state, and appends `review-approved`; repeating while approved is a no-op |
| `set-stage` | `projectId`, `stage`, optional `nextAction` | change lifecycle state and append history |
| `propose-rule` | `text`, optional `category`, `scope`, `projectId`, `rationale`, `evidence` | add a pending candidate; no rule is created |
| `confirm-rule` | `candidateId`, optional `scope` | promote a candidate to a rule; default keeps candidate scope |
| `reject-rule` | `candidateId` | remove a pending candidate and append history |
| `revoke-rule` | `ruleId` | remove an active rule and keep its record in history |
| `prepare-wechat` | `projectId`, optional `title`, `digest`, `author`, `cover`, `source` | create the WeChat handoff scaffold under `publish/wechat/` and set the stage to `wechat` |
| `save-source` | `id?`, `title`, optional `author`, `url`, `kind`, `note`, `projectId` | create or update a library source and return it; `projectId` pins it to that live project |
| `save-material` | `id?`, `title`, optional `form`, `body`, `sourceId`, `locator`, `note`, `confidence`, `status`, `tags`, `projectId` | create or update a material; `projectId` pins it to that live project |
| `link-materials` | `fromMaterialId`, `toMaterialId`, `linkKind` (or `kind`), optional `note` | create a directed material relation; rejects self-links, missing materials and duplicates |
| `delete-link` | `id` | HTTP only; remove one material relation |
| `delete-material` | `id` | HTTP only; remove the material and all links touching it |
| `delete-source` | `id` | HTTP only; remove the source and clear `sourceId` on affected materials |
| `save-style-card` | `id?`, `title`, optional `dimension`, `context`, `effect`, `excerpt`, `sourceTitle`, `sourceUrl`, `sourceLocator`, `annotation`, `move`, `avoid`, `whenNotToUse`, `beforeText`, `afterText`, `tags`, `projectId` | create or update a style card; `projectId` pins it |
| `delete-style-card` | `id` | HTTP only; remove a style card |
| `save-voice-sample` | `id?`, `title`, `excerpt`, optional `note`, `register`, `sourceTitle`, `sourceUrl`, `sourceLocator`, `tags`, `projectId` | create or update a voice sample; `register` defaults to `other`; `projectId` pins it |
| `delete-voice-sample` | `id` | HTTP only; remove a voice sample |
| `pin-library-item` | `kind` (`source`/`material`/`style`/`voice`), `id`, `projectId`, `pinned` boolean | add or remove a project pin on a live, non-archived project |
| `save-extraction-draft` | `draftId?`, `recordType`, optional `projectId`, and the type-specific payload fields plus optional `sourceDraftId`/`fromDraftId`/`toDraftId`; style/voice provenance uses `sourceTitle`/`sourceUrl`/`sourceLocator`, and voice drafts use `register` | create or update an AI extraction draft in the live project, or a workbench-level draft when `projectId` is omitted/null; only the model tool may call this among draft actions |
| `accept-extraction-draft` | `draftId` | HTTP only; recursively accept dependencies, create formal records pinned to the project, and remove drafts |
| `reject-extraction-draft` | `draftId` | HTTP only; remove the draft and its dependent pending drafts |

The client uses project, rule, review, WeChat and all Library actions (including the HTTP-only pin/unpin and deletes). The skill uses the model tool for all actions available to it; `delete-project` and `approve-review` are deliberately excluded so the model cannot delete projects or approve its own review. `pin-library-item`, and the Library deletes and unlinks are also excluded from the model tool; unpinning is UI-only. A session can pin a new record, or make an already visible source's direct pin explicit, only by passing `projectId` to a save action.

### Project-scoped state

`state` with a `projectId` returns a project-scoped view instead of the full overview. An invalid id returns `invalid-project-id`; an unknown id returns `project-not-found`.

- `scope` is `"project"`, `projectId` echoes the selected id, and `projects` contains only that project (with `artifacts`).
- `rules` contains every workbench-scoped rule reduced to `id`, `text`, `category`, `scope`, `createdAt`, plus the full records of rules scoped to this project. Shared rules keep their provenance (`rationale`, `evidence`, `fromCandidate`) only in the full overview.
- `candidates` contains every workbench-scoped candidate reduced to `id`, `text`, `category`, `scope`, plus the full records of candidates scoped to this project. Other projects' candidates are omitted.
- `history` contains only entries whose `projectId` is this project (last 80). Workbench-level events without a `projectId` are omitted.
- `library` contains directly pinned sources plus sources referenced by this project's pinned materials; only materials pinned to this project; links whose two endpoints are both in that material set; and style cards and voice samples pinned to this project. A directly pinned source, material, style card or voice sample reports `projectIds: [projectId]`; a source present only because a pinned material references it reports `projectIds: []`. Unpinned global library records and other projects' library records are omitted. The full overview returns the complete library with each record's full `projectIds`.
- `extractionDrafts` contains only pending drafts whose `projectId` is this project. Drafts never add records to `library`; other projects' drafts are omitted. Full overview returns all pending drafts.

The full overview (no `projectId`, and `GET /writing-workbench/api/state`) remains the source for the workbench UI and includes active and archived projects, omitting tombstones, plus the complete library and all pending `extractionDrafts`. Starting a conversation from the project page includes the project id in the prompt and tells the skill to pass it as `projectId` to `state`, so a new article's session does not receive other projects' descriptions, candidate evidence, history, unpinned library records or drafts. A scoped `state` for an archived project is allowed for read-only inspection and includes its `archivedAt`; a deleted project returns `project-not-found`.

### Archive and delete

- Archived projects are read-only until restored. `set-stage`, `prepare-wechat`, `propose-rule` with that project, Library save/pin calls with that `projectId`, and extraction-draft save/accept/reject return `project-archived`. `archive-project` and `unarchive-project` are allowed from both the HTTP action route and the model tool. Rule governance actions (`confirm-rule`, `reject-rule`, `revoke-rule`) remain available for archived projects.
- `delete-project` requires an archived project; an active project returns `project-not-archived`. It moves the project directory into the trash folder when it exists. The record stays in `state.json` with `deletedAt` so its id is never reused; `overview()` omits it, and all project actions treat it as `project-not-found`.
- Deleting removes project-scoped rules, pending project-scoped candidates and that project's extraction drafts from the active arrays but appends one `project-deleted` event containing the removed records, the project snapshot and the trash relative path. Workbench-scoped rules, workbench-scoped candidates and earlier history are unchanged. It also removes the project id from every source/material/style-card/voice-sample `projectIds`; the library records remain reusable. No UI clears the trash; files stay there until the user removes them.
- Directory move and state write cannot be one atomic transaction. The directory is moved first; if the atomic state write fails, the store attempts to move it back. A crash between the two leaves the state record archived and the files in `.trash/`. A session still writing to the old path can recreate an orphan `projects/<id>/` directory after deletion; docs tell the user to close active writing sessions before deleting.

Errors use `{ "ok": false, "code": "<code>", "message": "…" }`. Current codes include `invalid-input`, `invalid-root`, `invalid-project-id`, `project-not-found`, `project-archived`, `project-not-archived`, `review-not-ready`, `rule-not-found`, `candidate-not-found`, `duplicate-rule`, `duplicate-candidate`, `source-not-found`, `material-not-found`, `link-not-found`, `style-not-found`, `voice-not-found`, `duplicate-link`, `draft-not-found`, `unknown-action`, `state-invalid`, `config-unavailable`, `invalid-json`, `payload-too-large`. A non-GET/POST method returns 405.

No other route is registered.

## Model-facing surface

### Skill `writing-workbench`

Registered globally through `ctx.skills.register` while the Host plugin is alive. Its body is `lib/skill.md`. It contains the lifecycle, Library/save and pin actions, the concept-form and link vocabulary, the review rubric with severity and finding shape, the revision response rules, the truth/voice/AI rules, the editing contract, the user's baseline editorial rules, the review → candidate rule process, the WeChat handoff rules, and archive/delete guidance. Before editing a project, the skill calls `writing_workbench` with `action: "state"`; when a project id is supplied, it passes that id as `projectId` and works only from the scoped view, whose `library` contains only the records visible to that project. It treats archived projects as read-only until restored and directs deletion requests to the workbench page because the tool cannot delete.

### Tool `writing_workbench`

Registered through `ctx.tools.register` when a tools service is present. Parameters are a plain JSON Schema: `action` is required and its enum is the action table above minus `delete-project`, `approve-review`, `pin-library-item`, `delete-source`, `delete-material`, `delete-link`, `delete-style-card`, `delete-voice-sample`, `accept-extraction-draft` and `reject-extraction-draft`. `buildTool` rejects an action outside that enum as `unknown-action`. The schema also describes the Library and extraction fields (`id`, `draftId`, `recordType`, `author`, `url`, `kind`, `note`, `form`, `body`, `sourceId`, `sourceDraftId`, `locator`, `confidence`, `status`, `tags`, `fromMaterialId`, `fromDraftId`, `toMaterialId`, `toDraftId`, `linkKind`, `dimension`, `context`, `effect`, `excerpt`, `sourceTitle`, `sourceUrl`, `sourceLocator`, `annotation`, `move`, `avoid`, `whenNotToUse`, `beforeText`, `afterText`). Successful output is a JSON object, rendered as pretty-printed text:

- `state` → `{ "state": overview }`, or the project-scoped view when `projectId` is passed
- create / stage → `project`
- archive / unarchive → `project`
- propose → `candidate`
- confirm → `rule`
- reject → `candidate`
- revoke → `rule`
- prepare-wechat → `project`, `pack` (paths, articleCreated/metaCreated, image counts and missing images)
- save-source → `source`
- save-material → `material`
- link-materials → `link`
- save-style-card → `styleCard`
- save-voice-sample → `voiceSample`
- save-extraction-draft → `draft`

The tool omits the full `state` overview from every mutating action's result so a project session never regains the unscoped workbench view after its first update. A returned library record also reduces its `projectIds` to the supplied `projectId`, as in the scoped `state` view. Call `state` with the current `projectId` to refresh the scoped view. The HTTP action route still returns `{ ok: true, state: overview, …result }` for the workbench UI, and its mutation results keep the full overview. `save-source` and `save-style-card` accept an `id` to merge changes into an existing record; `save-material` and `save-voice-sample` do the same. A model's unscoped `state` also returns `extractionDrafts: []`; extraction drafts are pending and removed once the author accepts or rejects them in the workbench.

The model tool enforces project context on Library writes: `save-source`, `save-material`, `save-style-card` and `save-voice-sample` require a live, non-archived `projectId`, and saving with it pins the record to that project. An update by `id` is accepted only for a material, style card or voice sample already pinned to that project; a source update is accepted when the source is directly pinned to that project or referenced by a material pinned to it. Updating a referenced-only source with `projectId` also adds that direct pin. The HTTP UI route is not subject to those tool-only checks, so the author can curate global records, edit any source, and pin or unpin a source directly. A `state` call through the tool without `projectId` returns an empty `library` object (projects, rules, candidates and history still follow the unscoped behavior); a `state` call with `projectId` returns only that project's visible subset. A model can only see and mutate existing library records through a project context in which they are already pinned or referenced.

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

The page reads `/writing-workbench/api/state` on mount and uses `/writing-workbench/api/action` for its buttons. Tabs are Projects, Library, Styles, Rules, Evolution and Settings. The project conversation actions inject `onStartSession(prompt)` through the slot's `inject` callback. Each prompt names the skill and project and tells the skill to pass the project id to `state`; the Review and Revise prompts also point at pinned Library materials and style references and the rubric/response requirements. The Continue writing and Prepare WeChat pack actions sit in the project action bar. Inside **Deliverables**, directly after the `reviews/` row, a **Review loop** panel shows the `review` status, `rounds`, latest report, the `Review ⇄ Revise → Approve` flow, and its actions: **Start review / Review again**, **Revise**, and **Approve**. **Revise** is available for any project with an article, so a user can request their own revision changes without a prior review report; when findings have not been selected from the latest report, the prompt asks the skill to list them and wait before editing. **Approve** is enabled only in `awaiting-confirmation`; it calls `approve-review` through the HTTP action route, not the model tool. It calls `ctx.get('uiWorkspace').startSession(undefined, { prompt })`; the UI itself does not write article files.

**Library tab**. The Library page shows stats for materials, links, sources and a **Review queue** toggle (materials with `status: inbox` or confidence `single-source` / `unverified` / `disputed`). It has search, form, status and project filters; **New material** and **New source** modals; a **Concept map** that groups nodes into lanes by concept form and draws directed, colour-coded arrows for valid links between currently visible materials; and a selected-material panel that shows the body, source, locator, tags, project pin checkboxes, edit/delete actions and relation list. Selecting a node or material shows the panel; clicking the selected node/material again, clicking empty map/lane space, pressing Esc, or using **Clear selection** clears it. Each source row shows its details, project pin checkboxes and edit/delete actions; filtering by a project lists directly pinned sources plus sources referenced by that project's pinned materials. The selected panel can add a relation (`target` material, relation type, optional note) and remove one. The map is the only graph: no external library or graph dependency is loaded. The map renders at most 80 nodes and shows a “narrow the filters” notice when more match; the material list still covers all matching rows.

**Styles tab**. The Styles page shows style cards with dimension, context, effect, annotated excerpt, source link, transferable move, avoid/when-not-to-use guidance, optional before/after pair, tags, project pins, edit/delete. Style cards are grouped by their existing `dimension` in stable order (`structure`, `paragraph`, `sentence`, `tone`, `evidence`, `rhythm`, `other`); groups with no matching cards are hidden, headers show counts, and each group is collapsible. Groups start collapsed on first render; selecting a dimension in the filter expands that group, and a non-empty search expands all matching groups. Unknown legacy dimensions group under `other`. Voice samples appear in a separate section grouped by `register` in stable order (`conversational`, `reflective`, `explaining`, `argumentative`, `narrative`, `other`) with the same counts, collapsible behavior, register filter and search auto-expansion; each card shows its register badge plus excerpt, note, provenance, tags, project pins and edit/delete. The modals cover create and edit, including the voice register selector. A project page's **Research library** card shows visible sources with external links, the pinned materials count and concept-form chips, the pins' combined link count, and a short preview of source and material titles; it does not show sources that are neither directly pinned nor referenced by a pinned material. The page also shows pinned style cards and voice samples, with **Open in Library** / **Open styles** buttons that jump to project-filtered views. A project page still shows read-only information for archived projects, but pin controls are not exposed on the archived page.

The Projects page defaults to active projects and has a toggle that reveals archived projects. An active project page offers archive; an archived project page is read-only and offers restore plus a confirmed delete; deleting returns to the project list. The Settings tab has a Workspace section with the current folder in a path chip and a **Change folder…** button; it shows the default folder only when it differs. The dialog contains a folder path input, **Choose folder…**, **Use default**, Cancel and **Save folder**. **Choose folder…** opens the in-app folder browser when `uiWorkspace.listDirectory()` is available; otherwise it calls `uiWorkspace.pickDirectory()` for the native OS chooser (macOS, Windows, or desktop Linux with Zenity/KDialog; DSH falls back to the browse backend on remote, headless, or unsupported hosts). The browser lists subfolders with breadcrumbs and fills the path with **Use this folder**. Saving posts to `/writing-workbench/api/settings`, reloads state until the restarted plugin reports the requested root, closes on success, and shows a transient `Folder saved` notice.

## Verification boundary

- Host/store/client unit tests are in `tests/`; `npm run check` and `npm test` pass (64 tests at the time of this verification).
- Installed verification: DSH `0.3.0-rc.4`, desktop profile. The left-sidebar entry, empty workbench page, new-project form, and created project page were observed in the running app.
- Observed after installation: the **Continue writing** button opens a new DSH session and pre-fills the composer with the intended prompt. The prompt is not auto-sent.
- Observed after pressing Send: the skill loaded, called `writing_workbench` state, read the pending candidate without confirming it, wrote a `BRIEF.md` draft, set the project next action, and stopped at the brief confirmation gate. The stage stayed `brief`.
- Project-scoped state isolation and the project-id prompt text are covered by store, Host and Client unit tests. After restarting DSH `0.3.0-rc.4`, the installed Desktop app pre-filled **Continue writing** for a disposable project with `projectId: "prompt-check-ui"` and `只按返回的当前项目状态工作`; the prompt was not sent and the composer draft was cleared afterward.
- Archive/unarchive, read-only guards, the trash move, tombstone id non-reuse, project-scoped cleanup and tool exclusion of `delete-project` are covered by store, Host, WeChat and Client unit tests. In the same restarted Desktop app, a disposable project was archived through the UI: Projects hid it behind `Show archived (1)`, its page showed the read-only banner with only Restore project / Delete project, Restore brought back the active actions, and Delete opened a confirmation dialog then returned to the list. On disk the folder moved to `.trash/smoke-archive-delete-ui-…`, the state held a `deletedAt` tombstone and a `project-deleted` event. The fixture, trash entry and state were restored afterward. Still unit-tested only: agent tool calls on an archived project through a live session, and recovery from a crash between the folder move and the state write.
- Folder setting and legacy adoption were exercised in the installed Desktop app after recomposing the plugin: with no explicit root, the legacy default folder was moved once to `~/writing-workbench` with its state hash unchanged. The **Settings** tab showed the Workspace section with the folder path chip; **Change folder…** opened the dialog, which saved a temporary root through `configEditor`, closed, showed `Folder saved`, and displayed the new path. Opening the dialog again and clearing the field restored the default root with the existing project visible. The profile patch matched its pre-test backup and the saved state was unchanged. **Choose folder…** launched the native macOS chooser (`osascript` NSOpenPanel); no folder was selected in the automated check. Windows/Linux chooser behavior relies on DSH's directory-picker backends and was not run on those platforms, and the in-app folder browser (browse backend) was not exercised on this macOS host. Still unit-tested only: moving a legacy folder when the rename fails, a non-directory or invalid target path through the form, and the picker-unavailable error classifier.
- The **Review loop** panel was exercised on a reviewed project after recomposing the plugin: Deliverables showed the loop directly after Reviews with `Round 1`, `Needs re-review` (the article was newer than the latest report), the latest report path, the `Review ⇄ Revise → Approve` flow, and `Review again` / `Revise` / disabled `Approve` actions. Store and Host tests cover the complete approval path, idempotent approval, invalidation by a later article edit, `review-not-ready`, archived projects, and rejection of `approve-review` by the model tool. Not exercised in the live GUI: clicking Approve, and the archived-project view hiding the loop.
- DSH `0.4.0-alpha.1` compatibility check: the 0.4.0 bundle was skipped while `engines.dsh` accepted only `^0.3.0-rc.4`. After changing it to `^0.4.0-alpha.1` and recomposing, the bundle row returned, `include:dsh-writing-workbench` was active, `writing_workbench state` returned the agent project, and the Writing workbench sidebar entry and Projects panel rendered in the Desktop app. The upgrade guides for the target version were checked: none of their listed breaking surfaces are used by this plugin.
- Library and Styles UI check (DSH `0.4.0-alpha.1`, desktop profile, 2026-12-26): both tabs and the concept map rendered in the running app. Through the UI, a source with author/URL/note was created; an `idea` material and a `data` material were created from it with locator and tags; the map placed them in the Idea / claim and Data lanes and drew a `supports` arrow with a relation label; the selected-material panel showed the relation, and a project pin checkbox pinned the data material. A style card with a Sentence dimension, source, annotation, move, avoid, when-not-to-use, before/after pair and deduplicated tags, plus a voice sample, rendered and were pinned to the project. The project page showed `Materials: 1 · links: 0` (the unpinned claim was excluded), the pinned material preview, the style card and voice sample. **Open in Library** set the project filter and the review-queue toggle filtered to the two unverified materials. A live `writing_workbench` project-scoped `state` call returned only the pinned data material, its source, the pinned style card and voice sample; the unpinned claim was absent. All temporary records were removed through the Store afterward; the real library is empty again and the pre-existing rules, candidates and history were unchanged. Host tests cover the model-tool boundary in both directions: unscoped `state` returns an empty library, Library saves require a live `projectId`, and an `id` from another project (or an archived project) is rejected without changing it.
- Follow-up live GUI check of the previously unexercised paths (same DSH desktop install and workbench root, 2026-12-26): with 87 seeded materials the concept map exposed exactly 80 `AXButton` nodes, showed the “Showing the first 80 matching materials” notice, and the material list still rendered all matching rows; the nodes are now controls under the named map group rather than one image. Prefilled edit modals were opened and saved for a material (title/body/tags/note), a source (author/type/note), a style card (title/annotation/move/before/after) and a voice sample (title/excerpt/note/tags); each change was visible after saving. Project pin checkboxes were unchecked for a material, a style card and a voice sample and displayed unchecked. The remove-link, delete-material, delete-source, delete-style-card and delete-voice-sample actions each opened a native confirmation dialog with the expected text; confirming removed the relation/record. Source deletion cleared `sourceId` on the remaining material; the counters ended at 86 materials, 0 links, 0 sources, 0 style cards and 0 voice samples. The real state was then restored from the pre-test backup: revision 44, empty Library, 2 project records (one tombstone), 6 rules, 3 candidates and 30 history entries, exactly as before the check. The live workbench was reloaded and the Library confirmed empty.
- Direct source pin UI check (DSH desktop profile, real workbench, 2026-12-26): temporary sources and a material were added without changing the existing user records: one source pinned directly to project `agent`, one unpinned source referenced by a material pinned to `agent`, and one unrelated unpinned source. A Host `buildTool` state call for `agent` returned the direct source with `projectIds: ["agent"]`, the referenced source with `projectIds: []`, and neither the unrelated source nor any other project's records. The project page's **Research library** card showed both source titles with clickable external links, the material, the header count 3 and `Sources: 2 · materials: 1 · links: 0`. **Open in Library** switched to the `agent` filter and showed those two sources and the material, with only the directly pinned source checked for `agent`, and hid the unrelated source. Unchecking that source's `agent` checkbox succeeded without an error banner, persisted `projectIds: []`, removed it from the project page and from the tool-scoped state (which then contained only the referenced source with `projectIds: []`), and left the referenced source visible. Rechecking persisted `projectIds: ["agent"]`; the project card returned to `Sources: 2 · materials: 1 · links: 0`, and the filtered Library showed the direct source checked and the referenced-only source unchecked. The earlier legacy sources loaded with empty pins and the UI/default pin behavior remained intact. All temporary records were then removed through the Store and the normalized content compared equal to the pre-test state. The original state was restored atomically: revision 57, 3 project records (one tombstone), 6 user sources, 0 materials, 0 style cards, 0 voice samples, 9 rules, 0 candidates and 34 history entries. Reloading the live workbench confirmed the six user sources remained, with no temporary records or pins.
- AI extraction draft UI check (DSH desktop profile, real workbench, 2026-12-26): a disposable project and six drafts were seeded through the model tool: four Library drafts (source, two materials, link) and two Styles drafts (style card, voice sample). The pending sections rendered in both tabs with provenance, default `Inbox`/`Unverified` labels and the expected project, while the formal Library still had 0 materials and 0 links and Styles still had the pre-test 10 cards and 5 voice samples. Editing the source draft note and style-card draft annotation persisted. Accepting the link draft from Library recursively accepted its pending source and two material drafts, rewriting dependencies to new ids; the UI then showed 2 materials, 1 link and the new source, and the live state confirmed both materials carried the source id, `locator`, `status: inbox`, `confidence: unverified` and the temporary project pin. Accepting the style card produced a formal card carrying `sourceLocator: "opening paragraph"` and the edited annotation; the rejected voice draft opened the native confirmation dialog and then disappeared without creating a voice sample. All temporary records matched the expected footprint; the project folder was removed and the original state restored atomically: revision 89, 3 projects, 6 user sources all pinned to `harness-2`, 0 materials/links, 10 style cards, 5 voice samples, 9 rules, 0 candidates and 34 history entries. Reloading the workbench confirmed the user data was intact with no test records or drafts. Live click-through of selecting an extraction target and opening a real attachment session was not run; prompt templates, model-tool boundaries and draft persistence are covered by the unit tests. A later review pass fixed formal style/voice editor provenance payloads, accepted-source revalidation, dangling-draft cleanup on source/material deletion, link-draft endpoint editing, and disabled draft controls for archived projects; these final adjustments were verified by automated tests and a final plugin reload, not by a second live click-through.
- Workbench-only extraction UI check (same DSH desktop profile and real workbench, 2026-12-26): four `projectId: null` drafts were seeded through the model tool without a `projectId` (global style, voice, source, material). The Styles extraction target menu showed **Workbench (no project)**; selecting it enabled **Start AI extraction**, and the global drafts appeared with `Project: Workbench (no project)`. Accepting the global style produced a style card with `projectIds: []` (the Styles count moved from 10 to 11). Accepting the global material draft cascaded its global source draft; Library showed the new source/material and the live state confirmed both had `projectIds: []`, the material had `sourceId`/`locator` and `inbox`/`unverified`, and the voice draft stayed pending with `projectId: null`. A `buildTool` state call for project `harness-2` contained no `AUTO Global` records or drafts; the unscoped tool state returned no drafts and an empty Library. These global drafts/records do not pin to or leak into project scope. Temporary `AUTO Global` drafts and accepted records were removed selectively because unrelated user data had arrived during the check; the backup was not restored. After cleanup and reload the test data was absent and the user's added data was preserved; at cleanup the state was revision 146 with 3 projects, 19 sources (the six named user sources still pinned to `harness-2`), 33 materials, 0 links, 10 style cards, 5 voice samples, 0 drafts, 9 rules, 0 candidates and 35 history entries. Clicking Start to open a real attachment session was not exercised; global prompt templates and model-tool boundaries are covered by unit tests (64 tests at this verification).
- Concept-map selection exit check (same DSH desktop profile, 2026-12-26): clicking a concept-map node showed the selected-material panel and the **Clear selection** button. Clicking that same node again cleared the selection and restored the empty prompt; selecting the node and activating **Clear selection** cleared it; selecting the node and pressing Esc also cleared it. The visible hint documents the exit paths. The selection toggle is covered by unit tests; clicking empty lane/background space uses the same clear callback but was not separately clicked in the live check.
- Grouped Styles check (same DSH desktop profile, 2026-12-26): Styles rendered six dimension groups in stable order with counts (`Structure 4`, `Paragraph 1`, `Sentence 1`, `Tone 1`, `Evidence 2`, `Rhythm 1`) and all were collapsed on first render. Activating Structure expanded its group and showed four cards; activating it again collapsed them. Choosing Evidence from the dimension filter showed only Evidence 2 and auto-expanded its cards. Searching a shared tag (`对外技术`) auto-expanded all matching dimension groups; clearing the search and remounting restored the default collapsed overview. Voice samples remained in their separate section; voice register grouping was added and verified separately. The grouping helper and unknown-dimension → `other` behavior are unit-tested.
- Voice register check (same DSH desktop profile, 2026-12-26): the five existing voice samples were backfilled from the agreed mapping — reflective 1, argumentative 1, conversational 1, explaining 2 — with only `register` and timestamps changing. Styles showed the voice groups collapsed with counts (`Conversational 1`, `Reflective 1`, `Explaining 2`, `Argumentative 1`) and the **All voice registers** filter. Expanding Explaining showed two cards with `Explaining` badges; filtering Reflective left Style groups intact while showing and auto-expanding only `Reflective 1`. Register choices are validated for manual saves and AI drafts, missing legacy values normalize to `other`, and the grouping helper is unit-tested.
- Disposable-project verification: a sample article was reviewed through the Review button. The skill wrote a review report, did not change `article.md`, proposed three candidates, left the existing candidate untouched, and stopped for the user's selection. One candidate was confirmed through the Evolution UI (rule appeared in Rules), then revoked through the Rules UI. `prepare-wechat` was called on the same fixture and produced `article.md`, `meta.json`, `images.json` and `handoff.md`; the fixture directory was removed and the pre-test state file restored.
- md.doocs.org check: the full article was imported in headless Chrome via File → Import → Markdown → Web URL from a local HTTP server. The preview rendered headings, tables, code blocks and four images (all `naturalWidth` > 0) with no console errors. This used absolute local image URLs; the relative-image upload flow and an actual published WeChat draft were not verified by this run. Screenshot: `docs/verification/md-doocs-import.png`.
- Not yet verified: intended relative-image upload behavior in md.doocs.org and a real published WeChat draft; the user's own answers to the BRIEF confirmation questions; a real AI extraction session with uploaded historical/research attachments and actual model-generated drafts (the draft UI and model tool boundary were verified separately).

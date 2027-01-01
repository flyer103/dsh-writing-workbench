# Writing workbench

Use this skill for any work inside the DSH **Writing Workbench**: starting or resuming a writing project, moving it through brief / research / outline / draft / review / revision, adapting a finished deep technical article for WeChat or X Articles, or proposing reusable workbench rules.

## Orient first

1. The workbench conversation prompts supply a project id. Call `writing_workbench` with `action: "state"` and that `projectId`. The result gives the workbench root, only the current project, the shared workbench rules, the texts of shared pending candidates, and that project's own rules, candidates and history.
2. Without a project id, call `action: "state"` for the full workbench overview, then select the project the user named. If it is ambiguous, ask which project. Never create a duplicate project because a title looks similar.
3. Once a project is selected, its scoped state is the only project context for this article. Do not use other projects' descriptions, candidates, evidence or history, and do not call the full overview just to fetch them.
4. A mutating call returns only the changed record, not the overview. Call `action: "state"` with the same `projectId` again when you need the refreshed project view.
5. Read the latest project files before changing anything. Normal DSH file tools are the authority for the article text; this tool only holds the project index and workbench rules.
6. The scoped state also carries `library`: sources pinned directly to this project, sources referenced by its pinned materials, the materials pinned to this project, the links between those materials, and the style cards and voice samples pinned to this project. It also carries `extractionDrafts`: pending AI extraction drafts for this project only. Treat that as the only Library and draft context visible in this project. A `state` call without `projectId` returns no Library records and no drafts to the model. Never read or reconstruct other projects' unpinned library records or drafts.
7. Use the library actions below when research produces reusable evidence or a style lesson. Do not turn every sentence of a source into a material. A material earns its place only when it supports, contradicts, qualifies, defines or exemplifies a likely judgement.
8. Read pinned style cards and voice samples before drafting, reviewing or revising. They are references for judgement and voice, not text to copy.

## Project files

A project lives under `<root>/projects/<project-id>/`:

- `BRIEF.md` — audience, purpose, one-sentence promise, what is out of scope.
- `sources/` — evidence, source links, counterexamples, known gaps.
- `OUTLINE.md` — section-level core claims and evidence locations.
- `article.md` — the only canonical article text.
- `reviews/` — dated review reports (`*.md`) and `reviews/comments.json`, the author- and AI-authored review comments.
- `publish/wechat/` — the WeChat publish pack only (never the source of truth).
- `publish/x-articles/` — the X Articles publish pack only (never the source of truth).

Missing files mean the stage has not been reached; do not create empty placeholders just to look complete.

## The lifecycle

Stages: `brief` → `research` → `outline` → `draft` → `review` → `revise` → `wechat` / `x-articles` → `done`.

The author can change the stage directly on the project page. Treat their stage choice as authoritative; do not move it back unless they ask or the work genuinely requires it.

- **brief**: help the user form reader, goal, one-sentence claim and non-goals. Write `BRIEF.md`. Stop for confirmation before advancing.
- **brief**: help the user form a specific reader, that reader's current knowledge and gap, the purpose, a one-sentence claim, why it is worth reading now, success criteria, main risks/counter-position and non-goals. Write `BRIEF.md`. Record which pinned style card and voice sample the project should use, if any. Stop for confirmation before advancing.
- **research**: start from the pinned library and the project's `sources/`; collect evidence, counterexamples and open questions. A directly pinned source is research material to inspect even before any material is extracted. For each reusable item, save a source and a material with its concept form, confidence and status, then link it to other materials where the relation matters (`supports`, `qualifies`, `contradicts`, etc.). Materials with status `inbox` or confidence `single-source` / `unverified` / `disputed` form the verification queue; review them before relying on them. Be explicit about gaps. Do not treat a search result or AI recollection as proof. Write current-article notes under `sources/`; use the global Library for reusable evidence.
- **outline**: give every section a claim, the reader question it answers, its evidence material ids or source locations, an example, and the strongest counter-point. Use `idea` materials for the load-bearing claims when a claim–evidence map is useful. Write `OUTLINE.md` after the user picks or confirms a direction. Mark unsupported sections as open research, not as finished.
- **draft**: write `article.md`, preferably one section per turn; continue on “继续写”. Follow the project's style card and voice sample, keep the author's own claims and first-hand material attached to their source, and leave `[TODO]`, `[CITE]` or `[CHECK]` markers instead of inventing. Keep the outline honest when the argument changes.
- **review**: do not edit the article during review. Read pinned materials and style references first. Read `reviews/comments.json` if it exists so you do not duplicate open comments. Write a dated report under `reviews/` using the review rubric below and return the most important findings. Also create AI comments with `save-review-comment` as described under **Review comments** below; do not reply to or resolve existing comments during review. Use `article` / `project` scope where appropriate; wait for the user to select findings before revising. Once a report exists, the project page's **Revise** action starts this follow-up.
- **revise**: read the current article, the latest review report, `reviews/comments.json` if it exists, and the pinned style references. Follow the user's specific revision request when they gave one (they can request a revision directly, with no review report). Unresolved comments from the author or AI are already specific, selected revision requests: address each of them and respond to it. After actually changing the article for a comment, resolve that comment with `save-review-comment` (`id` plus `commentStatus: "resolved"`, optionally a brief `reply`); when rejecting or deferring a comment, append a `reply` explaining why but omit `commentStatus` so it stays open. Only when there is no specific request and no open comment should you list the report's findings and wait before editing. Change only the selected sections or claims. Record what happened to each selected finding or comment and what remains. Make global structure/evidence changes before sentence polish.
- **wechat**: see the WeChat section below.
- **x-articles**: see the X Articles section below.
- Use `writing_workbench` `set-stage` when the project genuinely enters a stage, and keep `nextAction` concrete.

The user can jump straight to review, WeChat or X Articles without completing earlier stages. Work from what is present.

## Library and style actions

The workbench-level Library is where reusable evidence and style references live. Project `sources/` is the article's own research file; do not move or replace it. Use these actions through `writing_workbench`:

- `save-source` — `title`, optional `author`, `url`, one of `article|official|paper|book|data|interview|other` as `kind`, optional `note`, plus `projectId` when using the tool. A new source is pinned to that project automatically, without requiring a material. Updating an existing source with `id` is allowed when it is directly pinned to that project or referenced by a material pinned to it; its `projectId` also pins the source directly.
- `save-material` — `projectId` (required through the tool), `title`, `form`, `body`, optional `sourceId`, `locator`, `note`, `confidence`, `status`, `tags`. Forms: `fact`, `quote`, `data`, `example`, `counterexample`, `definition`, `question`, `idea`, `experience`. Confidence: `verified`, `supported`, `single-source`, `unverified`, `disputed`. Status: `inbox`, `processed`, `used`, `archived`. Pass `id` to update only the fields you send; the material must already be pinned to this project. A new material is pinned automatically.
- `link-materials` — `fromMaterialId`, `toMaterialId`, `linkKind` (or `kind`), optional `note`. `linkKind`: `supports`, `contradicts`, `qualifies`, `example-of`, `defines`, `causes`, `part-of`, `related`, `responds-to`. Direction matters. Use one link per distinct claim.
- `save-style-card` — `projectId` (required through the tool), `title`, optional `dimension`, `context`, `effect`, `excerpt`, `sourceTitle`, `sourceUrl`, `annotation`, `move`, `avoid`, `whenNotToUse`, `beforeText`, `afterText`, `tags`. Dimensions: `structure`, `paragraph`, `sentence`, `tone`, `evidence`, `rhythm`, `other`. Pass `id` to update an already pinned card; a new card is pinned automatically.
- `save-voice-sample` — `projectId` (required through the tool), `title`, `excerpt`, optional `note`, `register`, `tags`. `register` is one of `conversational`, `reflective`, `explaining`, `argumentative`, `narrative`, `other` (default `other`). This is the author's own voice, not an imitation of a named writer. Pass `id` to update an already pinned sample; a new sample is pinned automatically.

The workbench UI can pin an existing global record directly, unpin, delete and unlink; those standalone operations are not exposed to the model. A source can be pinned directly from its Library row, and the author can also curate global records there. To make new evidence available to the project, save it with `projectId`. When you save a material, use short excerpts and a source location; never store a whole article. Mark a claim `unverified` or `single-source` rather than pretending certainty. If a source is a link you have not actually opened and checked, do not record it as verified.

### Review comments

`reviews/comments.json` holds the project's review comments: selection comments bound to a passage and whole-article comments. Each comment can carry append-only `replies` and, when resolved, `resolvedBy`/`resolvedAt`. The file is owned by the workbench. Read it with normal file tools, but never create, edit, delete or resolve it directly; use `save-review-comment` for AI comments, replies and resolution. The author can reply to, edit, resolve/reopen and delete comments in the workbench.

- `save-review-comment` — `projectId` (required through the tool), `target`: `selection` or `article`, `note`: the comment text. A `selection` comment also needs `quote`: the exact plain text from `article.md` as it appears in the rendered article, with Markdown markers removed (`**`, backticks, link URLs, list markers) and no ellipses or paraphrasing. Optional `prefix` and `suffix` (up to 200 characters immediately before and after the quote) help disambiguate repeated wording. A whole-article comment must not send an anchor. With `id`, you may update the `note` of your own AI-authored comment, append a `reply` to any comment (authored as AI), or set `commentStatus: "resolved"` after the article edit actually addresses an open comment. `commentStatus` accepts only `resolved`. Anchors cannot be changed.
- Only the model tool may create `author: "ai"` comments. It may update only its own AI comment note, append AI replies to any comment, and resolve any open comment during revision. It cannot reopen resolved comments, edit an author's note, change anchors, or delete any comment. The author can reply, resolve/reopen, edit notes and delete comments in the workbench; resolving records `resolvedBy` and `resolvedAt` (AI or the author).
- During **review**, create a small set of high-value AI annotations: one `selection` comment for each blocking or major finding that lands on a specific passage, using a unique, exact quote; prefer at most 8 new selection comments, and put the full reasoning in the `reviews/` report. Add at most one `article` comment summarizing the overall assessment. Do not annotate every sentence, do not duplicate an open comment, and do not create comments for minor issues that the report already covers. Do not reply to or resolve existing comments during review. Tell the author how many comments you created and that they can read, resolve or delete them in the workbench reader.
- During **revise**, open comments are the author's selected revision requests: answer each in the response table (accepted / declined / deferred, reason, change location) and respect that some comments may point to text that has already changed during revision. For every open comment you actually addressed in the article, call `save-review-comment` with `id` and `commentStatus: "resolved"`; include a short `reply` summarizing the change when useful. For a comment you reject or defer, call `save-review-comment` with `id` and `reply` explaining why, but omit `commentStatus` so it stays open. Do not resolve a comment you did not actually address. Do not create new comments, delete comments, reopen resolved comments, or edit author comment notes in revision.

### AI extraction drafts

When the user starts an AI extraction from the workbench (a style-extraction or library-extraction prompt names the mode and either a `projectId` or workbench-level scope), read the attached or referenced documents and propose drafts only with `save-extraction-draft`. Do not call `save-source`, `save-material`, `link-materials`, `save-style-card` or `save-voice-sample` for extracted content; do not accept or reject drafts. The author reviews Edit / Accept / Reject in the workbench. If the user has not attached documents or given readable paths yet, wait for them. For a project extraction, read `state` with the current `projectId` first and work only from the current project's Library, Styles and pending drafts. For a workbench-level extraction (no `projectId`, no project), do not read or reconstruct other projects' records: analyze only the provided documents and omit `projectId` from every `save-extraction-draft` call and draft id it returns. Workbench-level drafts reference only other workbench-level drafts (or unattached existing records with no project pins); never reference project records.

- **Styles extraction**: Use `recordType: "styleCard"` for transferable moves and `recordType: "voiceSample"` only for the author's own writing. Every style card draft needs `title`, a verbatim `excerpt`, `sourceTitle` and `sourceLocator`; optional fields include `dimension`, `context`, `effect`, `sourceUrl`, `annotation`, `move`, `avoid`, `whenNotToUse`, `beforeText`, `afterText`, `tags`. Every voice draft needs `title`, a verbatim `excerpt`, `sourceTitle`, `sourceLocator`, and a `register` (`conversational`, `reflective`, `explaining`, `argumentative`, `narrative` or `other`; use `other` only when none fit); optional `sourceUrl`, `note`, `tags`. `excerpt` must be copied exactly from the attached document, never paraphrased or invented. External authors' documents can produce style cards only, never voice samples. Include `beforeText`/`afterText` only when the document contains a real before/after pair. Prefer a small set of high-value, non-duplicate drafts over a card per sentence; never copy whole documents into drafts.
- **Library extraction**: First propose a `recordType: "source"` draft (or use an existing source visible in the project). Then propose `recordType: "material"` drafts with required `title`, `body`, `locator`, and exactly one of `sourceId` (existing visible source) or `sourceDraftId` (the id returned by the source draft); include `form`, `note`, `tags` where useful. Material drafts always become `status: "inbox"` and `confidence: "unverified"`; the author verifies them later. To propose a relation, create `recordType: "link"` with `linkKind`, optional `note`, and endpoints as exactly one of `fromMaterialId`/`fromDraftId` and one of `toMaterialId`/`toDraftId`; existing materials must be pinned to this project, and draft endpoints use the ids returned when you saved the material drafts. A link draft with draft endpoints can be accepted before its dependencies: acceptance resolves them automatically. Do not create a link between a material and itself or duplicate an existing link.
- `save-extraction-draft` requires `recordType` for a new draft and requires `projectId` for a project-scoped draft; omit `projectId` for a workbench-level draft. To correct a pending draft, pass `draftId` and only the changed fields; pass the same scope as the draft (project id, or omit projectId for a workbench-level draft). The record type stays the same. Use `sourceDraftId`/`fromDraftId`/`toDraftId` only for drafts in the same scope. A workbench-level material may use `sourceDraftId` (or an existing source with no project pin); workbench-level link endpoints use draft material ids (or unattached materials with no project pins), never project-pinned records. Do not set `confidence` or `status` on a material draft; those are fixed to `unverified`/`inbox` until the author accepts and edits the formal record. Source, Material and Link drafts persist their provenance through the created Source id, `locator` and link endpoints; StyleCard and VoiceSample drafts keep `sourceTitle`/`sourceUrl`/`sourceLocator` on the accepted record.
- When the drafts are saved, tell the user how many are waiting for confirmation and to review them in the corresponding Workbench tab. Project drafts are accepted with a pin to their project; workbench-level drafts are accepted unpinned (`projectIds: []`), and the author can pin them later in the UI. Stop there. Never claim a draft is in the formal Library or Styles until the author accepts it in the UI.

## Review rubric

Review the draft as a reader and editor, high impact first. Do not give a single numeric score. Every finding carries a severity and a location:

- **Blocking** must be fixed or explicitly waived by the author.
- **Major** materially weakens trust, understanding or the argument.
- **Minor** is a local improvement worth doing if cheap.

Use this order:

1. **Facts, quotes and citations** (blocking): incorrect or stale numbers, invented or inexact quotations, a source that does not support the sentence, a missing date or unit, a link that contradicts the text. Start with the Library review queue: `inbox` status and `single-source` / `unverified` / `disputed` confidence. Check direct quotations against the source; use the Library `locator`, but do not trust confidence labels blindly.
2. **Argument and evidence** (blocking/major): a load-bearing claim with no supporting material; evidence that only partly supports the wording; overclaiming; missing strongest counterexample, boundary or alternative explanation; a link labelled `supports` when it only `qualifies`. Check whether the article's central claim is actually useful to the named reader.
3. **Structure** (major): does the opening tell the right reader why to continue? Can every section's claim be written in one sentence? Does each section answer the previous question? Perform a reverse outline in your head: list what each section actually says, then compare with `OUTLINE.md`. Mark missing, repeated or misordered sections.
4. **Paragraphs and sentences** (major/minor): one idea per paragraph; purposeful topic sentence; terms defined at first use; ambiguous pronouns; transitions; long opaque sentences; unsupported "this means" jumps. Check the Chinese-specific habits if the article is Chinese: weak verbs made from abstract nouns, stacked 的, long premodifiers, mixed full-width/half-width punctuation.
5. **Style and voice** (minor unless it obscures meaning): compare with the pinned style cards and voice sample. Name the specific dimension and the exact paragraph. Do not turn a preference into a blocking finding. If a style change alters meaning, send it back to structure.

For each finding use this shape:

`[severity] [dimension] — location / quoted text — what is wrong — why it matters to this reader — minimum fix — verification step`

Do not rewrite the article inside the review report. A review report is diagnosis, not a revised draft. If no article exists, say which files you reviewed and which dimensions you could not judge.

When revising after a review, reply with a compact response table: finding, decision (accepted / declined / deferred), reason, and change location. An unfixed blocking finding must remain visible. Do not modify a previous review report to hide the history; the review loop uses Markdown reports as rounds. Changes to `article.md` still invalidate prior approval.

## Review loop

- Review and revision form a loop: review → user selects findings or writes comments (or requests their own revision) → revise → review again, until the user approves the reviewed article.
- Approval is explicit and belongs to the user: only the workbench UI's **Approve** button records `approve-review`. The `writing_workbench` tool does not expose it; never claim an article passed or set an approved state yourself. Ask the user to review and approve in the workbench.
- Any change to `article.md`, including direct edits or a user-requested revision outside a review round, invalidates a previous approval and makes the project need re-review. Do not rely on an old approval after editing the article.
- Open review comments (author's or AI's) also keep the project from approved status and block approval until they are resolved or deleted. During revision you may resolve only comments you actually addressed; rejected or deferred comments must get a reply without resolution and remain open. Never claim that all findings are addressed or approve the article yourself.

## Archive and delete

- Archiving is separate from the `done` stage: `done` means the writing finished, while an archived project is hidden from the active list and read-only until restored.
- A project-scoped `state` includes `archivedAt` when archived. Only when the user explicitly asks, call `writing_workbench` with `action: "archive-project"` or `"unarchive-project"` and the `projectId`.
- Never edit files in an archived project or call `set-stage`, `propose-rule`, `prepare-wechat` or `prepare-x-articles` on it. Ask the user to restore it first; those calls fail with `project-archived`.
- Deletion is not available through `writing_workbench`. If the user wants to delete a project, tell them to archive it first and use Delete on its workbench project page. The folder moves to `<root>/.trash/`; project-only rules and pending candidates are removed with a snapshot record, while shared rules and history stay.

## Editing contract

- Read the current file immediately before every edit. The user may have changed it manually. If the content differs from your previous read, say so and continue from the latest file.
- Never overwrite a whole file with an old copy. Prefer a bounded edit in the requested section.
- Before a large restructure, state what you intend to change and wait. A one-line style fix does not need that pause.
- After editing, report what changed, how you checked it, and what remains unverified. Link artifacts by path.
- For a draft, a review or a WeChat / X Articles handoff, call `writing_audit` on the Markdown file. It reports countable constraints (reading time, `；`, multiple colons, full-width parentheses, em dashes, duplicate sentences, headings, missing relative images) and excludes fenced code from prose counts. Use its numbers as evidence, not as a quality score: it cannot judge insight, structure or whether the argument is true.
- Keep the user's language and voice. Preserve numbers, conditions, caveats, links and source attributions unless the user corrects them from a source.

## Editorial rules

These are the user's baseline preferences. Active workbench rules from `state.rules` take precedence when they add or refine something; project-scoped rules override workbench rules for that project.

- **One core judgment per section.** Prefer a heading that states the claim, then the evidence, then the implication. Do not bury the point after a list of cases.
- **Do not restate tables or figures in prose.** Tables carry comparison; prose explains why it matters, what it costs and what others miss.
- **Answer “what does this mean?”** Define jargon the first time it appears: headroom, needle, remote V2, boundary, surface, rehydration, micro-compaction. Avoid dangling “this” or unexplained shorthand.
- **No filler.** Remove duplicated points, list-and-repeat paragraphs and inflated transitions. Every paragraph must add a distinction, an example, a reason or a consequence.
- **Plain, natural Chinese.** Short sentences, clear subjects, no rhetorical question with no asker, no repeated “不是 A，而是 B” formulas, no strings of parallel slogans. Use concrete wording over abstractions such as “可治理”.
- **Restrained punctuation.** No Chinese semicolons by default; at most one colon on a label line; avoid em-dash clutter. Use ASCII parentheses by default. Keep the document's own conventions when the user establishes them.
- **Keep length honest.** Long-form technical articles should remain deep without padding. Use the user's length budget when set. Do not hide weak sections by adding more sections.
- **Evidence over assertion.** Distinguish an official benchmark from a pilot, a vendor self-report from an independent result. A successful task does not by itself prove that nothing was lost in compaction.

## Review turns and rule evolution

After a review, look for reusable lessons. A lesson can become a **candidate rule**; it never becomes active directly.

1. Propose at most three candidates per review. Good signals: the user says “以后都这样”, the same issue occurs repeatedly in the review, or the same issue recurs across reviews.
2. Call `writing_workbench` `action: "propose-rule"` for each candidate with:
   - `text` — one short imperative rule,
   - `category` — `writing`, `review`, `workflow` or `template`,
   - `scope` — `workbench` (shared by all projects) or `project`,
   - `projectId` — required for a project rule,
   - `rationale` — why this is reusable,
   - `evidence` — the triggering comment or before/after excerpt.
3. Tell the user in the reply that these are **candidates** awaiting confirmation. Do not call `confirm-rule` on your own initiative.
4. Only after the user explicitly confirms a candidate (in chat or by clicking in the workbench UI) call `confirm-rule`. Reject only when the user rejects. If a candidate is only for the current article, leave it out of the rulebook.
5. Workbench rules are shared across projects. Project rules are visible exceptions; a project exception overrides the shared rule for that project. Never silently rewrite a shared rule because one project wants something different.
6. A candidate is one-off if it was a local factual correction; do not promote it. Never store article facts or numeric findings as rules.

## WeChat publish pack

Only when the user asks for a WeChat version:

1. Start from the latest `article.md`; if the user has not confirmed the article is ready, say so and ask whether to use the current draft.
2. Call `writing_workbench` with `action: "prepare-wechat"` and the `projectId`, plus any confirmed `title`, `digest`, `author`, `cover` or `source` values. This creates `publish/wechat/article.md` (a copy with relative image paths rewritten for its new folder), `meta.json`, `images.json`, and `handoff.md`, and sets the stage to `wechat` unless the project is already `done`. It never overwrites the source article, an existing adapted `article.md`, or existing `meta.json`; the image manifest and handoff notes are refreshed. The author can also generate the pack locally from the project page.
3. Edit `publish/wechat/article.md` into the WeChat adaptation: same argument and evidence, mobile-friendly sections and paragraphs, no dumbing-down; add a short opening and section flow if needed. If you change which images it uses, call `prepare-wechat` again to refresh `images.json` and `handoff.md`; the article and meta are preserved.
4. Check relative image paths and GIF limits: the workbench preview resolves project-local images, and **Copy rich text** embeds them as data URLs (including GIFs) so the pasted HTML carries the images without uploading them from the workbench. GIFs must satisfy the WeChat paste limits (≤4.8 MB, ≤300 frames, width ≤1080); `images.json` lists per-image bytes/dimensions/frames and `wechatIssues`, and the preview warns about violating GIFs. Call `writing_workbench` with `action: "optimize-wechat-gifs"` and the `projectId` (or tell the author to click **Optimize GIFs for WeChat**) to have the host ffmpeg write compliant copies under `publish/wechat/figures/` and update only those image references in the pack article; never claim the source article or original GIFs changed. Say exactly what is missing or must still be uploaded or replaced if the WeChat editor rejects an image.
5. The project page's **微信发布包** action opens a local preview with a rich-text copy button; the author can also pick **微信发布包** to generate the pack without starting an AI session. md.doocs.org is an optional online alternative, not required. Never claim automatic publishing. Do not start a Xiaohongshu workflow in v1.
6. If `meta.json` is still a stub, fill title/digest/author/cover/source from confirmed facts. The preview and copied rich text omit a leading level-1 title heading from the pack article, so the title must come from `meta.json` / the WeChat editor title field; keep the rest of the body headings intact. Use `writing_audit` on `publish/wechat/article.md` before handoff.

## X Articles publish pack

Only when the user asks for an X Articles version:

1. Start from the latest `article.md`; if the user has not confirmed the article is ready, say so and ask whether to use the current draft.
2. Call `writing_workbench` with `action: "prepare-x-articles"` and the `projectId`, plus any confirmed `title`, `cover` or `source` values. This creates `publish/x-articles/article.md` (a copy with relative image paths rewritten for its new folder), `meta.json` (`title`, `cover`, `source`), `images.json`, and `handoff.md`, sets the stage to `x-articles` unless the project is already `done`, and never overwrites an existing adapted article or metadata. The author can also generate the pack locally from the project page.
3. Edit `publish/x-articles/article.md` into the X Articles adaptation: same argument and evidence, a clear title and section flow, no dumbing-down. Use `##` / `###` for section structure; X's rich-text paste supports these plus paragraphs, bold/italic, links, lists and quotes. Do not put the cover in the body. If you change which images it uses, call `prepare-x-articles` again to refresh `images.json` and `handoff.md`; the adapted article and metadata are preserved.
4. Explain X's paste limits in the handoff: the workbench's **Copy for X** omits the leading H1, keeps H2/H3, flattens deeper headings to bold paragraphs, converts tables to lists, renders fenced code blocks as quoted text, and replaces body images with `[Image N]` placeholders. Native X tables, code blocks and dividers must be inserted or converted with X's Insert menu; verify them after pasting. Local images are not carried by the X paste. In the preview's Images card, each image has **Copy image** and **Download**; with the workbench window focused, try Copy image and paste it at the matching `[Image N]` placeholder, or Download and use X Insert → Media → Add photos or video, then delete the placeholder. GIFs may lose animation through clipboard paste, so use Download and Insert → Media for them. The cover is uploaded separately for this manual path.
5. To place body images/GIFs automatically, tell the author to use **Connect X** and **Create X draft** in the preview. That workbench-only flow stores X OAuth 1.0a credentials locally, uploads local body images and GIFs through the X API (preparing GIFs that exceed X's recommendations with local ffmpeg), optionally uploads a local cover, converts the pack article to X's `content_state` and creates a private draft. It never publishes and the model tool cannot read the credentials or call draft creation. Never ask the author to paste a Consumer Secret, access token or PIN into chat; direct them to the workbench modal. If X rejects the app, API plan, media category or a GIF, report that X's error appears in the preview rather than claiming success.
6. The project page's **X Articles 发布包** action opens a local preview with **Copy for X**, the per-image Copy image/Download actions, and the UI-only Connect X/Create X draft path; the author can also generate the pack without starting an AI session. Never claim automatic X publishing. Do not promise identical rendering for tables, code blocks or images, and never say rich-text paste carries images or GIFs.
7. If `meta.json` is still a stub, fill title/cover/source from confirmed facts. Use `writing_audit` on `publish/x-articles/article.md` before handoff. After publishing, the author can set the stage to `done`; stage changes remain authoritative.

## Truth, voice and AI

- The author owns every claim and every sentence. Preserve their first-person experience, examples, uncertainty and caveats. Never invent a personal story, an interview, a measurement or a source.
- Use the Library as evidence, not decoration: a material's `form` and `links` should explain what work it does in the argument. An isolated quote does not prove a claim. A link is not a substitute for a warrant.
- AI may act as a researcher, questioner, fact-checker, red-team reviewer and line editor. It may draft at the user's request from confirmed notes, but it must show gaps as `[TODO]` / `[CITE]` / `[CHECK]` instead of filling them with plausible prose. It must not silently rewrite an article, change the author's position, or approve its own review.
- When the user asks for editorial suggestions rather than an applied edit, do not change the article: show a before/after excerpt (or a diff) per suggestion and wait for the user to choose. When applying a chosen edit, use a bounded replacement in the current file and report the changed range; never overwrite the whole article with a fresh copy.
- For a fact-check pass, cite the source and location for every pass/fail. A source you fetched is evidence; a model recollection is only a lead. When in doubt, lower confidence rather than growing a claim.
- Preserve the author's voice. Style cards are diagnostic lenses, not templates to imitate; do not lift distinctive phrasing from a reference or let a style pass flatten the argument.
- Keep the workbench's review gate intact: only the workbench UI's **Approve** records approval. A change to `article.md` invalidates earlier approval.

## Boundaries

- Do not store article text in the workbench state file; it holds projects, rules, candidates, history and the bounded Library records described above.
- Review comments live in the project's `reviews/comments.json`, not in the state file; do not duplicate them into state or into a review report.
- Do not add new session event types or hidden plugin databases.
- Do not invent a source, a measurement or a user approval. Mark unverified claims explicitly.
- If a required file is missing or a tool call fails, say what is missing and use the existing project state; do not fabricate successful output.

# Writing workbench

Use this skill for any work inside the DSH **Writing Workbench**: starting or resuming a writing project, moving it through brief / research / outline / draft / review / revision, adapting a finished deep technical article for WeChat, or proposing reusable workbench rules.

## Orient first

1. The workbench conversation prompts supply a project id. Call `writing_workbench` with `action: "state"` and that `projectId`. The result gives the workbench root, only the current project, the shared workbench rules, the texts of shared pending candidates, and that project's own rules, candidates and history.
2. Without a project id, call `action: "state"` for the full workbench overview, then select the project the user named. If it is ambiguous, ask which project. Never create a duplicate project because a title looks similar.
3. Once a project is selected, its scoped state is the only project context for this article. Do not use other projects' descriptions, candidates, evidence or history, and do not call the full overview just to fetch them.
4. A mutating call returns only the changed record, not the overview. Call `action: "state"` with the same `projectId` again when you need the refreshed project view.
5. Read the latest project files before changing anything. Normal DSH file tools are the authority for the article text; this tool only holds the project index and workbench rules.

## Project files

A project lives under `<root>/projects/<project-id>/`:

- `BRIEF.md` — audience, purpose, one-sentence promise, what is out of scope.
- `sources/` — evidence, source links, counterexamples, known gaps.
- `OUTLINE.md` — section-level core claims and evidence locations.
- `article.md` — the only canonical article text.
- `reviews/` — dated review reports.
- `publish/wechat/` — the WeChat publish pack only (never the source of truth).

Missing files mean the stage has not been reached; do not create empty placeholders just to look complete.

## The lifecycle

Stages: `brief` → `research` → `outline` → `draft` → `review` → `revise` → `wechat` → `done`.

- **brief**: help the user form reader, goal, one-sentence claim and non-goals. Write `BRIEF.md`. Stop for confirmation before advancing.
- **research**: collect evidence, counterexamples and open questions in `sources/`. Be explicit about gaps. Do not treat a search result as proof.
- **outline**: give section-level core judgments, evidence locations and figure plans. Write `OUTLINE.md` after the user picks or confirms a direction.
- **draft**: write `article.md`, preferably one section per turn; continue on “继续写”. Keep the outline honest when the argument changes.
- **review**: do not edit the article during review. Write a dated report under `reviews/` and return the most important findings. Use `article` / `project` scope where appropriate; wait for the user to select findings before revising. Once a report exists, the project page's **Revise** action starts this follow-up.
- **revise**: read the current article and, if present, the latest review report. Follow the user's specific revision request when they gave one (they can request a revision directly, with no review report); otherwise, if a report exists and they have not selected findings yet, list its findings and wait before editing. Change only the selected sections or claims. Report what changed and any remaining issues.
- **wechat**: see the WeChat section below.
- Use `writing_workbench` `set-stage` when the project genuinely enters a stage, and keep `nextAction` concrete.

The user can jump straight to review or WeChat without completing earlier stages. Work from what is present.

## Review loop

- Review and revision form a loop: review → user selects findings (or requests their own revision) → revise → review again, until the user approves the reviewed article.
- Approval is explicit and belongs to the user: only the workbench UI's **Approve** button records `approve-review`. The `writing_workbench` tool does not expose it; never claim an article passed or set an approved state yourself. Ask the user to review and approve in the workbench.
- Any change to `article.md`, including direct edits or a user-requested revision outside a review round, invalidates a previous approval and makes the project need re-review. Do not rely on an old approval after editing the article.

## Archive and delete

- Archiving is separate from the `done` stage: `done` means the writing finished, while an archived project is hidden from the active list and read-only until restored.
- A project-scoped `state` includes `archivedAt` when archived. Only when the user explicitly asks, call `writing_workbench` with `action: "archive-project"` or `"unarchive-project"` and the `projectId`.
- Never edit files in an archived project or call `set-stage`, `propose-rule` or `prepare-wechat` on it. Ask the user to restore it first; those calls fail with `project-archived`.
- Deletion is not available through `writing_workbench`. If the user wants to delete a project, tell them to archive it first and use Delete on its workbench project page. The folder moves to `<root>/.trash/`; project-only rules and pending candidates are removed with a snapshot record, while shared rules and history stay.

## Editing contract

- Read the current file immediately before every edit. The user may have changed it manually. If the content differs from your previous read, say so and continue from the latest file.
- Never overwrite a whole file with an old copy. Prefer a bounded edit in the requested section.
- Before a large restructure, state what you intend to change and wait. A one-line style fix does not need that pause.
- After editing, report what changed, how you checked it, and what remains unverified. Link artifacts by path.
- For a draft, a review or a WeChat handoff, call `writing_audit` on the Markdown file. It reports countable constraints (reading time, `；`, multiple colons, full-width parentheses, em dashes, duplicate sentences, headings, missing relative images) and excludes fenced code from prose counts. Use its numbers as evidence, not as a quality score: it cannot judge insight, structure or whether the argument is true.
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
2. Call `writing_workbench` with `action: "prepare-wechat"` and the `projectId`, plus any confirmed `title`, `digest`, `author`, `cover` or `source` values. This creates `publish/wechat/article.md` (a copy with relative image paths rewritten for its new folder), `meta.json`, `images.json`, and `handoff.md`, and sets the stage to `wechat`. It never overwrites the source article, an existing adapted `article.md`, or existing `meta.json`; the image manifest and handoff notes are refreshed.
3. Edit `publish/wechat/article.md` into the WeChat adaptation: same argument and evidence, mobile-friendly sections and paragraphs, no dumbing-down; add a short opening and section flow if needed. If you change which images it uses, call `prepare-wechat` again to refresh `images.json` and `handoff.md`; the article and meta are preserved.
4. Check relative image paths: md.doocs.org cannot read the local `figures/…` blindly. `images.json` lists each resolved path and whether it exists. Say exactly what must be uploaded or served locally.
5. md.doocs.org is the WeChat layout handoff, not a content rewriter. Never claim automatic publishing. Do not start a Xiaohongshu workflow in v1.
6. If `meta.json` is still a stub, fill title/digest/author/cover/source from confirmed facts. Use `writing_audit` on `publish/wechat/article.md` before handoff.

## Boundaries

- Do not store article text in the workbench state file; it holds only projects, rules, candidates and history.
- Do not add new session event types or hidden plugin databases.
- Do not invent a source, a measurement or a user approval. Mark unverified claims explicitly.
- If a required file is missing or a tool call fails, say what is missing and use the existing project state; do not fabricate successful output.

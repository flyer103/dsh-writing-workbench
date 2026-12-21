# dsh-writing-workbench

A **writing workbench** for DeepSeek Harness: a standalone space for long-form technical articles, review, an evolving shared rulebook, and a WeChat publication handoff.

English | [中文](README.zh.md)

## Current shape (v0.1)

- Independent left-sidebar entry: **Writing workbench**.
- Project list, project creation, and a project page.
- Archive and restore projects. Archived projects are hidden from the active list by default, are read-only, and keep their files, rules and history. Delete is available only on an archived project's page: the folder moves to `<workbench root>/.trash/`, project-only rules and pending candidates are removed with a history snapshot, and the project id is never reused. The model tool cannot delete projects.
- The project page shows stage, next action, which deliverables exist, project exceptions and shared rules.
- Reusable lessons from a review appear as **rule candidates**. They become rules only after you confirm them in the UI. Rules can be revoked; changes stay in the evolution record.
- The `writing-workbench` skill covers brief, research, outline, draft, review, revision and WeChat handoff.
- The `writing_workbench` tool reads and updates projects, stage, rules and candidates, and its `prepare-wechat` action builds the WeChat handoff pack.
- The `writing_audit` tool checks countable constraints: reading time, semicolons, multiple colons, full-width parentheses, em dashes, duplicate sentences, headings, and missing relative images.
- The WeChat end is a handoff pack only: `publish/wechat/article.md`, `meta.json`, `images.json`, `handoff.md`. `prepare-wechat` copies the source and rewrites relative image paths, but never overwrites an existing adapted article, metadata or the source. Layout happens in [md.doocs.org](https://md.doocs.org/); there is no automatic login or publishing.
- Xiaohongshu, auto-publish and a dedicated article editor are not in v1.

## Install

```bash
dsh plugin --profile desktop add /absolute/path/to/dsh-writing-workbench
```

You can also add this local directory through **Plugins → Add plugin** in DSH.

After installation a **Writing workbench** entry appears in the left sidebar.

## Workbench folder

The default root is:

```text
~/writing-workbench
```

It is created on the first project. Open the workbench **Settings** tab and use **Change folder…**, or set the plugin's `root` option, for another absolute or `~/…` path. The dialog's **Choose folder…** uses DSH's directory picker: the native OS chooser on macOS, Windows and desktop Linux with Zenity/KDialog, and an in-app folder browser on the browse backend (remote or headless hosts). You can also type the path directly. Changing the folder only switches where the workbench reads; files in the previous folder stay where they are. Existing data in the old default `~/git/src/github.com/flyer103/writing` is moved to the new default once when no explicit `root` is configured.

```text
writing-workbench/
  state.json
  projects/
    <project-id>/
      BRIEF.md
      sources/
      OUTLINE.md
      article.md
      reviews/
      publish/wechat/
```

`state.json` holds only the project index, rules, candidates and history. The article and research notes are ordinary Markdown files you can edit directly.

## Use

1. Open **Writing workbench** from the left sidebar.
2. Use **New project** to create a project. It starts in the `brief` stage.
3. On the project page, **Continue writing** opens a normal DSH session and pre-fills the composer with the prompt. Press Send, and the conversation handles brief, research, outline and drafting.
4. **Deliverables** shows a **Review loop** after `reviews/` once an article exists: `Review ⇄ Revise → Approve`. Review and revision repeat until you click **Approve**; any later edit to the article, including your own requested revision, makes the approval stale and returns to **Needs re-review**. **Revise** is available whenever an article exists; without a specific request it lists the latest report's findings and waits for your selection. Loop buttons open a DSH session with the matching prompt; **Approve** is a workbench-only action, not available to the model tool.
5. Rule candidates live on the **Evolution** page. Nothing becomes active before you confirm it; confirmed rules can be revoked from **Rules**.

Rule scope:

- `workbench`: shared across articles, the default.
- `project`: an exception for one project, shown explicitly on that project page and in Rules.
- A one-off edit instruction is not a rule.

## Known boundaries

- The project-page actions call `uiWorkspace.startSession(undefined, { prompt })` to open a new session. They do not record a session id or permanently bind a DSH session to a project.
- Archive is a state and UI guard. The plugin's tool refuses project writes on archived projects, but ordinary file tools can still edit files in an archived folder.
- Delete moves the folder to `.trash/`; there is no UI to empty it. Close any active writing session for the project before deleting, because a session still writing to the old path can recreate an orphan folder.
- Each action prompt carries the project id, and the skill passes it to `writing_workbench state`. That returns a project-scoped view: the current project, shared workbench rules, shared candidate texts, and this project's own candidates and history. Other projects' descriptions, candidate evidence and history stay out of the session context.
- Creating a project only creates its folder and state. The writing session produces `BRIEF.md`, `OUTLINE.md`, `article.md` and the rest; a missing file means the stage has not been reached.
- **Continue writing** has been verified through opening a new session, pre-filling the prompt, and sending it: the `writing-workbench` skill read the workbench state and rules, drafted `BRIEF.md`, and stopped at the confirmation gate. A disposable sample project also verified the review flow: the review wrote a report without changing the article, proposed three candidates, and one candidate was confirmed and revoked through the Evolution and Rules UI. The test project was then removed.
- Rule candidates after a review depend on the model following the skill and calling `writing_workbench`. The plugin does not force a review turn to produce them.
- There is no UI yet for importing an individual existing project folder; choosing a workbench folder reads its `state.json` and `projects/`.
- Review approval is recorded only through the workbench's **Approve** button; the model tool cannot approve a review, and editing the article after approval invalidates it.
- Only Chinese and English UI are provided. There is no standalone article editor, comment threads or multi-user collaboration.
- WeChat layout is still manual in md.doocs.org. Relative image paths (for example `figures/fig.png`) must be uploaded or served through a local md-cli before layout; the skill asks for an `images.json` inventory. `prepare-wechat` was exercised on a disposable project. A headless Chrome run also imported the full article into md.doocs.org: the preview rendered headings, tables, code blocks and all four local images with no browser errors. That run served absolute local image URLs; the relative-image upload flow and final WeChat publishing were not verified.

## Development

```bash
npm run check   # node --check for the three entry files
npm test        # node --test; host, store and client unit tests
```

There is no build step and no third-party runtime dependency. Unit tests do not replace GUI verification after installing; see `AGENTS.md`.

- [docs/DESIGN.md](docs/DESIGN.md) — confirmed interaction direction and v1 scope.
- [docs/CONTRACT.md](docs/CONTRACT.md) — state, HTTP routes, tool actions and rule semantics.

## License

MIT
